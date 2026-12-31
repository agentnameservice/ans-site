---
layout: ../layouts/ContentPage.astro
title: Community
eyebrow: Community
heading: Help build ANS.
description: Contribute code, improve the specifications, test an integration, or help another developer get started. Participation is open to everyone.
---

## General questions

For general questions about ANS or the ANS Trust Index, email [contact@ansinfo.ai](mailto:contact@ansinfo.ai).

## Start with a contribution

- **Improve the specifications.** Report an ambiguity, discuss a requirement, or
  propose an interoperable extension in the
  [ANS specification](https://github.com/agentnameservice/ans-spec/issues) or the
  [ANS Trust Index specification](https://github.com/agentnameservice/trust-index-spec/issues)
  issue tracker.
- **Build and test.** Choose an [implementation or SDK](../ecosystem/), try it in
  your environment, and report reproducible issues in its repository.
- **Improve the documentation.** Clarify an example, correct a link, or explain a
  working integration and its assumptions.
- **Review and help.** Review a proposed change, reproduce an issue, or answer a
  question. These contributions are part of maintaining the project.

Read the [ANS contribution guide](https://github.com/agentnameservice/.github/blob/main/CONTRIBUTING.md)
before submitting a pull request. It applies to every repository, and each
repository's own guide adds its requirements. Sign off your commits under the
Developer Certificate of Origin and follow the project's
[Code of Conduct](https://github.com/agentnameservice/governance/blob/main/CODE_OF_CONDUCT.md).

## Where discussion happens

Use GitHub issues and pull requests in the relevant repository for technical
questions and proposed changes. Include your environment, the behavior you expected,
and enough detail for someone else to reproduce the issue.

Project-wide questions and TSC business belong in the
[governance repository](https://github.com/agentnameservice/governance/issues).
Meeting announcements, agendas, and notes are linked from the relevant issues.
There is no standing meeting schedule; anyone can attend open project meetings.

## Grow your involvement

The contributor track progresses from contributor to member, reviewer, and
maintainer. The [contributor ladder](https://github.com/agentnameservice/governance/blob/main/CONTRIBUTOR_LADDER.md)
describes the responsibilities and nomination process for each role.

Repository maintainers review and merge technical work. The TSC handles
project-wide governance and escalated decisions. Read the
[governance overview](../governance/) to meet the TSC and find the team responsible
for a repository.

## Write for the ANS community

Have you connected an agent to ANS, tested a verifier, or worked through an
integration problem? Show other developers what you tried, what happened, and
how to reproduce it.

- [Read the community blog](../blog/)
- [Read the submission guide and start an article](../blog/submit/)

## Share an integration

Open an issue with public source, installation instructions, the ANS features it
supports, and tests showing that invalid identities or requests are rejected.
Document limitations and distinguish examples and research previews from supported
releases. A working integration should explain where verification is enforced and
what changes when it fails.

For a signal or a signal source for Agent Trust Discovery, state where the evidence
comes from, which records are signed, and what the score is when evidence is missing.

## Report sensitive issues through the right channel

Follow the affected repository's security policy for suspected vulnerabilities.
Each specification has its own policy: the
[ANS specification](https://github.com/agentnameservice/ans-spec/blob/main/SECURITY.md)
and the [ANS Trust Index specification](https://github.com/agentnameservice/trust-index-spec/blob/main/SECURITY.md).
The project-wide [security policy](https://github.com/agentnameservice/governance/blob/main/SECURITY.md)
describes the reporting process. To find another affected project, use the
[implementation directory](../ecosystem/). Use the reporting process in the Code
of Conduct for conduct concerns.
