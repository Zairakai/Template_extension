#!/usr/bin/env bats
#
# Tests of scripts/init.sh: the placeholders that depend on the host of the project.
# The script runs on a copy of the template, without the install (INIT_INSTALL=0) and with a fake docker.
#

# A fresh copy of the template to run init.sh on.
setup_copy() {
  mkdir -p "$COPY"
  (cd "$TEMPLATE" && tar --exclude=.git --exclude=node_modules -cf - .) | tar -xf - -C "$COPY"
}

setup() {
  TEMPLATE="$(cd "${BATS_TEST_DIRNAME}/../.." && pwd)"
  COPY="${BATS_TEST_TMPDIR}/extension"
  setup_copy

  # init.sh only checks that docker exists when no browser is removed.
  mkdir -p "${BATS_TEST_TMPDIR}/bin"
  printf '#!/usr/bin/env bash\nexit 0\n' > "${BATS_TEST_TMPDIR}/bin/docker"
  chmod +x "${BATS_TEST_TMPDIR}/bin/docker"
  export PATH="${BATS_TEST_TMPDIR}/bin:${PATH}"
}

# Runs init.sh in the copy, with the answers of the environment (no terminal: nothing is asked).
init() {
  cd "$COPY" || return 1
  run env EXTENSION_SLUG=demo-ext EXTENSION_NAME="Demo Ext" EXTENSION_DESCRIPTION="A demo" \
    MAINTAINER_NAME="Jane Doe" FIREFOX_ID_DOMAIN=example.test INIT_INSTALL=0 "$@" bash scripts/init.sh < /dev/null
}

repository_of_translations() {
  sed -n "s/^export const TRANSLATION_REPOSITORY = '\(.*\)'$/\1/p" "${COPY}/src/shared/links.ts"
}

@test "on GitHub, the links of the translation notice point to the repository" {
  init HOST=github REPOSITORY=someone/demo-ext
  [ "$status" -eq 0 ]
  [ "$(repository_of_translations)" = "https://github.com/someone/demo-ext" ]
}

@test "on GitHub, the form of the translation issues is published" {
  init HOST=github REPOSITORY=someone/demo-ext
  [ "$status" -eq 0 ]
  [ -f "${COPY}/.github/ISSUE_TEMPLATE/translation.yml" ]
}

@test "on GitLab, the notice has no link: the forms of GitHub would not work" {
  init HOST=gitlab REPOSITORY=group/demo-ext
  [ "$status" -eq 0 ]
  [ -z "$(repository_of_translations)" ]
  [ -f "${COPY}/.gitlab-ci.yml" ]
  [ ! -e "${COPY}/.github" ]
}

@test "without a host, the notice has no link" {
  init HOST=none
  [ "$status" -eq 0 ]
  [ -z "$(repository_of_translations)" ]
}

@test "on GitHub without a repository, the notice has no link" {
  init HOST=github
  [ "$status" -eq 0 ]
  [ -z "$(repository_of_translations)" ]
}

# One field of package.json, read as JSON ("-" when it is not there).
package_field() {
  python3 -c '
import json, sys
value = json.load(open(sys.argv[1]))
for key in sys.argv[2].split("."):
    value = value.get(key) if isinstance(value, dict) else None
print("-" if value is None else value)
' "${COPY}/package.json" "$1"
}

@test "on GitHub, package.json points to the repository and its issues" {
  init HOST=github REPOSITORY=someone/demo-ext SERVICE_DESK_TOKEN=desk@example.test
  [ "$status" -eq 0 ]
  [ "$(package_field homepage)" = "https://github.com/someone/demo-ext" ]
  [ "$(package_field bugs.url)" = "https://github.com/someone/demo-ext/issues" ]
  [ "$(package_field bugs.email)" = "desk@example.test" ]
  [ "$(package_field repository.url)" = "git+https://github.com/someone/demo-ext.git" ]
}

@test "on GitLab, the issues of package.json are at the address of GitLab" {
  init HOST=gitlab REPOSITORY=group/demo-ext
  [ "$status" -eq 0 ]
  [ "$(package_field bugs.url)" = "https://gitlab.com/group/demo-ext/-/issues" ]
}

@test "without a service desk, package.json has no e-mail for the issues" {
  init HOST=github REPOSITORY=someone/demo-ext
  [ "$status" -eq 0 ]
  [ "$(package_field bugs.email)" = "-" ]
  [ "$(package_field bugs.url)" = "https://github.com/someone/demo-ext/issues" ]
}

@test "without a repository, package.json says nothing of one, and stays valid" {
  init HOST=none
  [ "$status" -eq 0 ]
  [ "$(package_field homepage)" = "-" ]
  [ "$(package_field repository)" = "-" ]
  [ "$(package_field bugs)" = "-" ]
  [ "$(package_field name)" = "demo-ext" ]
}

@test "the creator is the author and the maintainer, the author of the template a contributor" {
  init HOST=none MAINTAINER_NAME="Jane Doe" MAINTAINER_EMAIL=jane@example.test MAINTAINER_URL=https://example.test/jane
  [ "$status" -eq 0 ]
  [ "$(package_field author)" = "Jane Doe <jane@example.test> (https://example.test/jane)" ]
  run python3 -c '
import json, sys
people = json.load(open(sys.argv[1]))["contributors"]
print(json.dumps(people))
' "${COPY}/package.json"
  [[ "$output" == *'"name": "Jane Doe", "email": "jane@example.test", "url": "https://example.test/jane", "role": "Maintainer"'* ]]
  [[ "$output" == *'"name": "Stanislas Poisson"'*'"role": "Contributor"'* ]]
}

@test "without an e-mail or a web page, the maintainer has only a name, and package.json stays valid" {
  init HOST=none MAINTAINER_NAME="Jane Doe" MAINTAINER_EMAIL= MAINTAINER_URL=
  [ "$status" -eq 0 ]
  [ "$(package_field author)" = "Jane Doe" ]
  run python3 -c '
import json, sys
print(json.load(open(sys.argv[1]))["contributors"][0])
' "${COPY}/package.json"
  [ "$output" = "{'name': 'Jane Doe', 'role': 'Maintainer'}" ]
}

@test "the maintainer is required" {
  init HOST=none MAINTAINER_NAME= GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
  [ "$status" -ne 0 ]
  [[ "$output" == *"maintainer is required"* ]]
}

@test "the license keeps the line of the template and adds the one of the creator, with the year of today" {
  init HOST=none MAINTAINER_NAME="Jane Doe"
  [ "$status" -eq 0 ]
  run grep "^Copyright" "${COPY}/LICENSE"
  [ "${lines[0]}" = "Copyright (c) 2026 Stanislas Poisson (Zairakai)" ]
  [ "${lines[1]}" = "Copyright (c) $(date +%Y) Jane Doe" ]
}

@test "the security policy has the e-mail of the maintainer as the private contact" {
  init HOST=gitlab REPOSITORY=group/demo-ext MAINTAINER_EMAIL=jane@example.test
  [ "$status" -eq 0 ]
  grep -qF "\`jane@example.test\`" "${COPY}/SECURITY.md"
  grep -q '^\[issues\]: https://gitlab.com/group/demo-ext/-/issues$' "${COPY}/SECURITY.md"
  run ! grep -q "the-white-rabbits" "${COPY}/SECURITY.md"
}

@test "without an e-mail, the security policy has no private contact row" {
  init HOST=none MAINTAINER_EMAIL=
  [ "$status" -eq 0 ]
  run ! grep -q "Email" "${COPY}/SECURITY.md"
}

firefox_id() {
  sed -n 's/.*"id": "\(.*\)".*/\1/p' "${COPY}/manifests/firefox.json"
}

@test "the id of the Firefox add-on is at the domain that is given" {
  init HOST=none FIREFOX_ID_DOMAIN=jane.example
  [ "$status" -eq 0 ]
  [ "$(firefox_id)" = "demo-ext@jane.example" ]
}

@test "the domain of the Firefox id comes from the web page of the maintainer, then from the e-mail" {
  init HOST=none FIREFOX_ID_DOMAIN= MAINTAINER_URL=https://www.jane.example/about MAINTAINER_EMAIL=jane@mail.example
  [ "$status" -eq 0 ]
  [ "$(firefox_id)" = "demo-ext@jane.example" ]

  setup_copy
  init HOST=none FIREFOX_ID_DOMAIN= MAINTAINER_URL= MAINTAINER_EMAIL=jane@mail.example
  [ "$status" -eq 0 ]
  [ "$(firefox_id)" = "demo-ext@mail.example" ]
}

@test "Firefox needs a domain for its id, and nothing is invented" {
  init HOST=none FIREFOX_ID_DOMAIN= MAINTAINER_URL= MAINTAINER_EMAIL=
  [ "$status" -ne 0 ]
  [[ "$output" == *"domain of the Firefox id is required"* ]]
}

@test "without Firefox, no domain is needed for its id" {
  init HOST=none BROWSERS=chromium FIREFOX_ID_DOMAIN= MAINTAINER_URL= MAINTAINER_EMAIL=
  [ "$status" -eq 0 ]
}

@test "no placeholder is left in the sources" {
  init HOST=github REPOSITORY=someone/demo-ext
  [ "$status" -eq 0 ]
  run grep -rn -E '\{\{[A-Z_]+\}\}' "${COPY}/src"
  [ "$status" -eq 1 ]
}

# The browsers of the tests in a real browser follow the ones that the extension supports, on both hosts: Chrome and
# Edge run the chromium build, Firefox the firefox one.
@test "the tests in a real browser follow the browsers, on GitHub" {
  init HOST=github REPOSITORY=someone/demo-ext BROWSERS=chromium
  [ "$status" -eq 0 ]
  grep -q 'browser: \[chrome, edge\]' "${COPY}/.github/workflows/ci.yml"

  rm -rf "$COPY"
  setup_copy
  init HOST=github REPOSITORY=someone/demo-ext BROWSERS=firefox
  grep -q 'browser: \[firefox\]' "${COPY}/.github/workflows/ci.yml"
}

@test "the tests in a real browser follow the browsers, on GitLab, the same ones as on GitHub" {
  init HOST=gitlab REPOSITORY=group/demo-ext BROWSERS=chromium
  [ "$status" -eq 0 ]
  grep -q 'BROWSER: \[chrome, edge\]' "${COPY}/.gitlab-ci.yml"

  rm -rf "$COPY"
  setup_copy
  init HOST=gitlab REPOSITORY=group/demo-ext BROWSERS="chromium firefox"
  grep -q 'BROWSER: \[chrome, edge, firefox\]' "${COPY}/.gitlab-ci.yml"
}
