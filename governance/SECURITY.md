# Security Policy

> This project follows the [Zairakai Global Security Policy][handbook-security].  
> Please refer to it for standard protections, response timeline, and contact information.

---

## Supported Versions

Only the latest version of this extension receives security updates.

---

## Reporting Vulnerabilities

| Channel | Description | Contact / Link |
| :--- | :--- | :--- |
| **Issues** | For non-sensitive issues (bugs, public vulnerabilities). | [Open Issue][issues] |
| **Email** | Private contact, for a vulnerability. | `security@the-white-rabbits.fr` |

Please **do not disclose vulnerabilities publicly** until they have been reviewed.

---

## Security Features

| Layer | Protection |
| :--- | :--- |
| **Permissions** | The manifest asks for the least: what the extension does not use is not requested. |
| **Code** | No remote code: everything that runs is in the package. Strict TypeScript and ESLint. |
| **Data** | The settings stay in the storage of the browser; nothing is sent anywhere. |
| **Supply chain** | Dependencies are updated and audited automatically; commits and tags are signed. |
| **CI** | The quality gate, the tests in a real browser and the zips are made by the pipeline. |

---

## Security Scope

`{{EXTENSION_NAME}}`: {{EXTENSION_DESCRIPTION}}

---

[handbook-security]: https://gitlab.com/zairakai/handbook/-/blob/main/SECURITY.md
[issues]: {{REPOSITORY_URL}}/issues
