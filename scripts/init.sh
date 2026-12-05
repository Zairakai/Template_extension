#!/usr/bin/env bash
#
# Turns this template into a new browser extension: asks for its details and the
# browsers it supports, replaces the {{PLACEHOLDERS}}, removes the browsers that
# are not supported, installs the dependencies, publishes the files that
# @zairakai/js-dev-tools provides (configs, governance, git hooks), formats
# them (make quality-fix), then removes itself.
#
# Interactive:      bash scripts/init.sh
# Non interactive:  EXTENSION_SLUG=my-extension EXTENSION_NAME="My Extension" \
#                     EXTENSION_DESCRIPTION="Does X" BROWSERS="chromium" \
#                     INIT_INSTALL=1 bash scripts/init.sh
#
# Variables:
#   EXTENSION_SLUG, EXTENSION_NAME,
#   EXTENSION_DESCRIPTION              required
#   MAINTAINER_NAME                    the creator of the extension, its maintainer in package.json (default: the
#                                      name of git); MAINTAINER_EMAIL and MAINTAINER_URL are optional
#   FIREFOX_ID_DOMAIN                  the domain of the id of the Firefox add-on (slug@domain), when Firefox is supported
#                                      (default: the domain of MAINTAINER_URL, else of MAINTAINER_EMAIL)
#   BROWSERS                           the browsers to support, among the ones of
#                                      browsers.json (default: all of them)
#   SERVICE_DESK_TOKEN                 optional, the GitLab Service Desk address
#   HOST                               where the project lives: github (default), gitlab or none; it
#                                      decides the CI files that are kept
#   REPOSITORY                         optional, owner/name on that host, for the links of the governance files
#   INIT_INSTALL=1|0                   install and publish (asked when unset;
#                                      without a terminal the default is 0)
#   INIT_QUALITY=1|0                   run make quality at the end (same rule)
#   NODE_IMAGE                         image used for npm and make
#                                      (default zairakai/node:latest-dev)

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NODE_IMAGE="${NODE_IMAGE:-zairakai/node:latest-dev}"
DEV_TOOLS_SETUP="node_modules/@zairakai/js-dev-tools/scripts/setup-project.sh"

# HELPERS
# ================
die() {
  echo "init: $1" >&2
  exit 1
}

# Asks for a variable unless it is already set in the environment.
ask() {
  local name="$1" label="$2" default="${3:-}" answer

  if [[ -n "${!name:-}" ]]; then
    return 0
  fi

  # Without a terminal there is nobody to ask: the default is used.
  if [[ ! -t 0 ]]; then
    printf -v "$name" '%s' "$default"
    return 0
  fi

  if [[ -n "$default" ]]; then
    read -r -p "${label} [${default}]: " answer
    answer="${answer:-$default}"
  else
    read -r -p "${label}: " answer
  fi

  printf -v "$name" '%s' "$answer"
}

# Asks a yes or no question: INIT_* unset means ask, 1 means yes, 0 means no.
confirm() {
  local name="$1" label="$2" answer

  if [[ -n "${!name:-}" ]]; then
    [[ "${!name}" == "1" ]]
    return
  fi

  if [[ ! -t 0 ]]; then
    return 1
  fi

  read -r -p "${label} [Y/n]: " answer
  [[ -z "$answer" || "$answer" =~ ^[Yy] ]]
}

# Runs a command in the Node image, as the current user, in the project.
in_docker() {
  docker run --rm -u "$(id -u):$(id -g)" \
    -v "${ROOT}:/app" -w /app -e HOME=/tmp \
    "$NODE_IMAGE" "$@"
}

# Replaces each "latest" of package.json with ^ and the installed version.
# The text is JavaScript for node, so the shell must not expand it.
# shellcheck disable=SC2016
PIN_LATEST='
const fs = require("fs");
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
for (const section of ["dependencies", "devDependencies"]) {
  for (const [name, range] of Object.entries(pkg[section] || {})) {
    if (range !== "latest") continue;
    const installed = require(`./node_modules/${name}/package.json`).version;
    pkg[section][name] = `^${installed}`;
  }
}
fs.writeFileSync("package.json", JSON.stringify(pkg, null, 2) + "\n");
'

# Sets the ref of the js-dev-tools include in .gitlab-ci.yml to the installed version.
# The text is JavaScript for node, so the shell must not expand it.
# shellcheck disable=SC2016
SET_CI_REF='
const fs = require("fs");
const { version } = require("./node_modules/@zairakai/js-dev-tools/package.json");
const ci = fs.readFileSync(".gitlab-ci.yml", "utf8").replace(/ref: 0\.0\.0/g, `ref: ${version}`);
fs.writeFileSync(".gitlab-ci.yml", ci);
'

# The files of the template that can hold a placeholder: not .git, not the
# dependencies, not this script nor its tests (they hold placeholders as text).
# find and grep -I exist in every grep, GNU or busybox.
template_files() {
  find . \( -name .git -o -name node_modules \) -prune -o -type f \
    ! -name init.sh ! -name init.bats -print0
}

# Prints the lines of a file that match a pattern (nothing when none do), and
# stops the script when grep itself fails.
matches() {
  local status=0

  grep -In "$1" "$2" || status=$?
  [[ "$status" -le 1 ]] || die "grep failed on $2"
}

# VALUES
# ================
ask EXTENSION_SLUG "Extension slug (lowercase, kebab-case)"
[[ "$EXTENSION_SLUG" =~ ^[a-z][a-z0-9]*(-[a-z0-9]+)*$ ]] ||
  die "the slug must be lowercase kebab-case, got '${EXTENSION_SLUG}'"

ask EXTENSION_NAME "Name shown in the browser"
[[ -n "$EXTENSION_NAME" ]] || die "the name is required"
[[ "$EXTENSION_NAME" != *[\"\\]* ]] ||
  die "the name must not contain a double quote or a backslash"

ask EXTENSION_DESCRIPTION "One-line description"
[[ -n "$EXTENSION_DESCRIPTION" ]] || die "the description is required"
[[ "$EXTENSION_DESCRIPTION" != *[\"\\]* ]] ||
  die "the description must not contain a double quote or a backslash"

# The creator of the extension is its maintainer; the author of the template stays a contributor (package.json).
ask MAINTAINER_NAME "Name of the maintainer" "$(git config user.name 2>/dev/null || true)"
[[ -n "$MAINTAINER_NAME" ]] || die "the name of the maintainer is required"
[[ "$MAINTAINER_NAME" != *[\"\\]* ]] ||
  die "the name of the maintainer must not contain a double quote or a backslash"
ask MAINTAINER_EMAIL "E-mail of the maintainer (optional, Enter to skip)"
ask MAINTAINER_URL "Web page of the maintainer (optional, Enter to skip)"
for value in "$MAINTAINER_EMAIL" "$MAINTAINER_URL"; do
  [[ "$value" != *[\"\\]* ]] ||
    die "the e-mail and the web page of the maintainer must not contain a double quote or a backslash"
done

# The browsers of browsers.json, from which the extension keeps the ones it supports.
KNOWN_BROWSERS="$(grep -o '^  "[a-z0-9-]*"' "${ROOT}/browsers.json" | tr -d ' "' | tr '\n' ' ')"
ask BROWSERS "Browsers to support (${KNOWN_BROWSERS% })" "${KNOWN_BROWSERS% }"
for browser in $BROWSERS; do
  [[ " ${KNOWN_BROWSERS}" == *" ${browser} "* ]] ||
    die "unknown browser '${browser}', known: ${KNOWN_BROWSERS% }"
done
[[ -n "${BROWSERS// /}" ]] || die "the extension needs at least one browser"

# Firefox identifies an extension by an id that looks like an e-mail address (slug@domain): the domain is the one of the
# creator, from the web page of the maintainer or from the e-mail, and it is asked when neither gives one.
if [[ " ${BROWSERS} " == *" firefox "* ]]; then
  firefox_domain=""
  if [[ -n "$MAINTAINER_URL" ]]; then
    firefox_domain="$(printf '%s' "$MAINTAINER_URL" | sed -E 's#^[A-Za-z]+://##; s#[/:?\#].*$##; s#^www\.##')"
  elif [[ "$MAINTAINER_EMAIL" == *@* ]]; then
    firefox_domain="${MAINTAINER_EMAIL#*@}"
  fi
  ask FIREFOX_ID_DOMAIN "Domain of the Firefox id (slug@domain)" "$firefox_domain"
  [[ "$FIREFOX_ID_DOMAIN" =~ ^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$ ]] ||
    die "the domain of the Firefox id is required (letters, digits, dots and dashes), got '${FIREFOX_ID_DOMAIN:-}'"
fi
FIREFOX_ID_DOMAIN="${FIREFOX_ID_DOMAIN:-}"

ask SERVICE_DESK_TOKEN "GitLab Service Desk address (optional, Enter to skip)"
ask HOST "Where the project lives (github, gitlab or none)" "github"
[[ "$HOST" =~ ^(github|gitlab|none)$ ]] || die "the host must be github, gitlab or none, got '${HOST}'"
ask REPOSITORY "Path of the repository, owner/name (optional, Enter to skip)"

# The address of the repository and what a change request is called depend on the host.
case "$HOST" in
  github) REPOSITORY_URL="https://github.com/${REPOSITORY}"; REVIEW_REQUEST="pull request" ;;
  gitlab) REPOSITORY_URL="https://gitlab.com/${REPOSITORY}"; REVIEW_REQUEST="merge request" ;;
  *) REPOSITORY_URL=""; REVIEW_REQUEST="change request" ;;
esac
[[ -n "$REPOSITORY" ]] || REPOSITORY_URL=""

# The year of the copyright line of the creator, in the LICENSE next to the one of the template.
YEAR="$(date +%Y)"

# The author of package.json, as npm writes it: Name <e-mail> (web page).
MAINTAINER_AUTHOR="$MAINTAINER_NAME"
[[ -z "$MAINTAINER_EMAIL" ]] || MAINTAINER_AUTHOR+=" <${MAINTAINER_EMAIL}>"
[[ -z "$MAINTAINER_URL" ]] || MAINTAINER_AUTHOR+=" (${MAINTAINER_URL})"

# The page of the issues is not the same on both hosts.
ISSUES_URL=""
if [[ -n "$REPOSITORY_URL" ]]; then
  ISSUES_URL="${REPOSITORY_URL}/issues"
  [[ "$HOST" != "gitlab" ]] || ISSUES_URL="${REPOSITORY_URL}/-/issues"
fi

# The links of the notice of a translation that nobody checked (report a mistake, edit the file) are the ones of GitHub:
# on another host, or without a repository, the notice has no link.
TRANSLATION_URL=""
[[ "$HOST" != "github" ]] || TRANSLATION_URL="$REPOSITORY_URL"

export EXTENSION_SLUG EXTENSION_NAME EXTENSION_DESCRIPTION SERVICE_DESK_TOKEN HOST REPOSITORY REPOSITORY_URL ISSUES_URL MAINTAINER_NAME MAINTAINER_EMAIL MAINTAINER_URL MAINTAINER_AUTHOR YEAR FIREFOX_ID_DOMAIN TRANSLATION_URL REVIEW_REQUEST

# REPLACEMENT
# ================
cd "$ROOT"

# The browsers that are not supported are removed from the list, with their manifest.
command -v docker >/dev/null || die "docker is needed"
for browser in $KNOWN_BROWSERS; do
  [[ " ${BROWSERS} " == *" ${browser} "* ]] || in_docker node tools/browsers.mjs remove "$browser"
done

# The CI of the host that was chosen is put in place, the other one goes with the folder.
case "$HOST" in
  github) cp -R ci/github/. . ;;
  gitlab) cp ci/gitlab/.gitlab-ci.yml . ;;
esac
rm -rf -- ci

# The tests in a real browser follow the browsers that are supported: Chrome and Edge run the chromium build.
github_browsers=()
gitlab_browsers=()
if [[ " ${BROWSERS} " == *" chromium "* ]]; then
  github_browsers+=(chrome edge)
  gitlab_browsers+=(chrome edge)
fi
if [[ " ${BROWSERS} " == *" firefox "* ]]; then
  github_browsers+=(firefox)
  gitlab_browsers+=(firefox)
fi
printf -v GITHUB_MATRIX '%s, ' "${github_browsers[@]}"
printf -v GITLAB_MATRIX '%s, ' "${gitlab_browsers[@]}"
GITHUB_MATRIX="${GITHUB_MATRIX%, }"
GITLAB_MATRIX="${GITLAB_MATRIX%, }"
export GITHUB_MATRIX GITLAB_MATRIX
[[ ! -f .github/workflows/ci.yml ]] || perl -pi -e 's/browser: \[chrome, edge, firefox\]/browser: [$ENV{GITHUB_MATRIX}]/' .github/workflows/ci.yml
[[ ! -f .gitlab-ci.yml ]] || perl -pi -e 's/BROWSER: \[chrome, edge, firefox\]/BROWSER: [$ENV{GITLAB_MATRIX}]/' .gitlab-ci.yml

# The note for the people who start from the template is not for the package.
perl -0pi -e 's/<!-- template:start -->.*?<!-- template:end -->\n+//s' README.md

while IFS= read -r -d '' file; do
  [[ -n "$(matches '{{' "$file")" ]] || continue
  perl -pi -e '
    s/\{\{EXTENSION_SLUG\}\}/$ENV{EXTENSION_SLUG}/g;
    s/\{\{EXTENSION_NAME\}\}/$ENV{EXTENSION_NAME}/g;
    s/\{\{EXTENSION_DESCRIPTION\}\}/$ENV{EXTENSION_DESCRIPTION}/g;
    s/\{\{SERVICE_DESK_TOKEN\}\}/$ENV{SERVICE_DESK_TOKEN}/g;
    s/\{\{REPOSITORY_URL\}\}/$ENV{REPOSITORY_URL}/g;
    s/\{\{ISSUES_URL\}\}/$ENV{ISSUES_URL}/g;
    s/\{\{MAINTAINER_AUTHOR\}\}/$ENV{MAINTAINER_AUTHOR}/g;
    s/\{\{YEAR\}\}/$ENV{YEAR}/g;
    s/\{\{FIREFOX_ID_DOMAIN\}\}/$ENV{FIREFOX_ID_DOMAIN}/g;
    s/\{\{MAINTAINER_NAME\}\}/$ENV{MAINTAINER_NAME}/g;
    s/\{\{MAINTAINER_EMAIL\}\}/$ENV{MAINTAINER_EMAIL}/g;
    s/\{\{MAINTAINER_URL\}\}/$ENV{MAINTAINER_URL}/g;
    s/\{\{TRANSLATION_URL\}\}/$ENV{TRANSLATION_URL}/g;
    s/\{\{REVIEW_REQUEST\}\}/$ENV{REVIEW_REQUEST}/g;
  ' "$file"
done < <(template_files)

# What package.json cannot say without a repository, a service desk or a contact is left out, not written empty.
[[ -n "$REPOSITORY_URL" ]] || perl -0pi -e '
  s/^  "homepage": "",\n//m;
  s/^  "repository": \{\n    "type": "git",\n    "url": "git\+\.git"\n  \},\n//m;
  s/^    "url": "",\n//m;
' package.json
[[ -n "$SERVICE_DESK_TOKEN" ]] || perl -0pi -e '
  s/,\n    "email": ""\n/\n/;
  s/^    "email": ""\n//m;
' package.json
[[ -n "$MAINTAINER_EMAIL" ]] || perl -0pi -e 's/^      "email": "",\n//m' package.json
[[ -n "$MAINTAINER_URL" ]] || perl -0pi -e 's/^      "url": "",\n//m' package.json
perl -0pi -e 's/^  "bugs": \{\n  \},\n//m' package.json

leftover=""
while IFS= read -r -d '' file; do
  found="$(matches '{{[A-Z_]*}}' "$file")"
  [[ -z "$found" ]] || leftover+="${file}:${found}"$'\n'
done < <(template_files)
[[ -z "$leftover" ]] || die "placeholders left:"$'\n'"${leftover}"

# INSTALL AND PUBLISH
# ================
# The files that js-dev-tools provides are never copied in the template: they
# come from the version that is installed, so they are up to date.
installed=0
question="Install and publish the dev-tools files (runs in Docker)?"
if confirm INIT_INSTALL "$question"; then
  command -v docker >/dev/null || die "docker is needed for the install"

  # The git hooks of dev-tools need a repository.
  [[ -d .git ]] || git init -q -b main

  # The template asks for the latest version of every tool, so that a new
  # package starts up to date whatever the major is. Once installed, each
  # "latest" becomes the range of the version that was installed (^X.Y.Z).
  in_docker bash -c "
    set -e
    npm install
    node -e '${PIN_LATEST}'
    npm install --package-lock-only
    for group in quality style testing hooks; do
      bash ${DEV_TOOLS_SETUP} --publish=\$group
    done
    if [ -f .gitlab-ci.yml ]; then node -e '${SET_CI_REF}'; fi
    bash ${DEV_TOOLS_SETUP} --publish=governance
  "
  installed=1
fi

# The contributing guide and the security policy of an extension are the ones of the template, not the ones of
# dev-tools, which describe an npm package (its scripts, its hooks, its shell tests). CODE_OF_CONDUCT stays the
# shared one.
cp governance/CONTRIBUTING.md governance/SECURITY.md .
rm -rf -- governance
# Without an address for the repository, the link to its issues goes.
[[ -n "$REPOSITORY_URL" ]] || perl -ni -e 'print unless /\[issues\]/' SECURITY.md
# The private contact is the e-mail of the maintainer: without one, the row goes.
[[ -n "$MAINTAINER_EMAIL" ]] || perl -ni -e 'print unless /\*\*Email\*\*/' SECURITY.md

# The governance stub leaves two TODO lines, which this package can fill.
export TODO_DESK="TODO: add your project service desk email"
export TODO_SCOPE="TODO: describe what this package interacts with"
export SCOPE_LINE="\`${EXTENSION_NAME}\`: ${EXTENSION_DESCRIPTION}"
if [[ -f SECURITY.md ]]; then
  if [[ -n "$SERVICE_DESK_TOKEN" ]]; then
    perl -pi -e 's/$ENV{TODO_DESK}/$ENV{SERVICE_DESK_TOKEN}/' SECURITY.md
  else
    perl -ni -e 'print unless /$ENV{TODO_DESK}/' SECURITY.md
  fi

  perl -pi -e 's/<!-- $ENV{TODO_SCOPE}.*-->/$ENV{SCOPE_LINE}/' SECURITY.md
fi

# The governance files point to a package of the npm-packages group of GitLab: an extension lives where the user says.
if [[ -n "$REPOSITORY" ]]; then
  for file in SECURITY.md CONTRIBUTING.md CODE_OF_CONDUCT.md; do
    [[ -f "$file" ]] || continue
    if [[ "$HOST" == "github" ]]; then
      perl -pi -e '
        s{GitLab Issues}{GitHub Issues}g;
        s{https://gitlab\.com/zairakai/npm-packages/\Q$ENV{EXTENSION_SLUG}\E/-/issues}{https://github.com/$ENV{REPOSITORY}/issues}g;
        s{https://gitlab\.com/zairakai/npm-packages/\Q$ENV{EXTENSION_SLUG}\E}{https://github.com/$ENV{REPOSITORY}}g;
      ' "$file"
    else
      perl -pi -e 's{zairakai/npm-packages/\Q$ENV{EXTENSION_SLUG}\E}{$ENV{REPOSITORY}}g' "$file"
    fi
  done
fi

# CLEANUP
# ================
# The tests of the template's own script are not the tests of the extension.
rm -rf -- "${ROOT}/scripts" "${ROOT}/tests/bats"

echo "${EXTENSION_NAME} is ready, for: ${BROWSERS}."

# CHECK
# ================
if [[ "$installed" == "1" ]]; then
  # The published files are formatted as the quality tools want them.
  in_docker make quality-fix || echo "init: make quality-fix reported problems"

  if confirm INIT_QUALITY "Run make quality now?"; then
    in_docker make quality
  fi
else
  echo "Next, in the Node image:"
  echo "  npm install"
  echo "  for each of quality, style, testing and hooks: bash ${DEV_TOOLS_SETUP} --publish=<group>"
  echo "  (set the ref of .gitlab-ci.yml to the installed version of @zairakai/js-dev-tools)"
  echo "  bash ${DEV_TOOLS_SETUP} --publish=governance"
  echo "  make quality-fix"
  echo "  make quality"
fi
