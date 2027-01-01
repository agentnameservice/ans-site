---
layout: ../layouts/ContentPage.astro
title: About ANS
eyebrow: About the project
heading: An open foundation for agent identity and trust.
description: Agent Name Service defines how agents register a domain-anchored identity and prove it to peers. The ANS Trust Index defines the five dimensions a trust index scores them on and the signed evaluation it returns.
---

## What ANS provides

ANS combines domain control, certificates, and transparency records to help an
application verify an agent's registered identity. Authentication checks identity,
current registration status, and possession of the associated private key.

ANS and the ANS Trust Index publish [specification releases](../docs/) independently.
The project includes reference implementations, SDKs, and integrations with
different levels of maturity. See [implementations](../ecosystem/) for their scope
and public source, and [how it works](../how-it-works/) for the overview.

## What the ANS Trust Index provides

The [ANS Trust Index](https://github.com/agentnameservice/trust-index-spec)
defines the five dimensions a trust index scores a registered agent on: integrity,
identity, solvency, behavior, and safety. A conforming trust index scores them from
the agent's sealed transparency-log records and other signals, and returns a signed
evaluation with a recommended profile and risk factors. The specification leaves the
scoring method to each provider.

The project publishes the specification and a reference implementation,
[Agent Trust Discovery](https://github.com/agentnameservice/agent-trust-discovery).
It does not operate a trust index. Any provider can run one, and
two providers may score the same agent differently. This section describes the
specification; see [what the reference implementation does today](../for-developers/#ans-trust-index-quickstart).
An evaluation reports evidence, not a guarantee of behavior.

## Use cases

- **Partner and supplier APIs:** verify that a peer is bound to the expected
  agent registration before exchanging business information.
- **Agent gateways and tool services:** authenticate a caller and apply existing
  permissions to its identity before forwarding a request.
- **Lifecycle operations:** detect expired or revoked registrations and manage
  changes to the certificates used by registered agents.
- **Delegation decisions:** read a signed evaluation before handing an
  authenticated agent a task, and limit what it may do when a dimension scores low.

These are integration patterns. A platform must explicitly implement ANS
verification, and any trust evaluation it relies on, and enforce the result.
Registration does not automatically connect an agent to every assistant,
marketplace, or directory.

## Identity and application policy

ANS authentication identifies the peer. Your application decides what that peer
may do. Authorization, user delegation, business reputation, and safe behavior
remain separate concerns.

Sealed metadata digests can bind published metadata to a registration; they do not
attest the code executing on a remote machine. Optional Verified Identities can
add separately proven identity relationships where an implementation supports them.
A trust evaluation is not authentication: a trust index scores registered agents
from their sealed records, and ANS authentication still establishes who the peer is.

## Project history

ANS builds on _Agent Name Service for Secure AI Agent Discovery_, contributed as
an IETF Internet-Draft. The current draft is
[draft-narajala-courtney-ansv2-02](https://datatracker.ietf.org/doc/draft-narajala-courtney-ansv2/). The [specification repository](https://github.com/agentnameservice/ans-spec#origin)
records that work and its authors.

On June 23, 2026, the Linux Foundation
[announced its intent to launch ANS](https://www.linuxfoundation.org/press/linux-foundation-announces-intent-to-launch-agent-name-service-to-establish-trusted-identity-infrastructure-for-ai-agents).
On November 10, 2026, ANS
[launched as a Linux Foundation project](https://www.linuxfoundation.org/press/linux-foundation-welcomes-agent-name-service-to-bring-verifiable-identity-and-discovery-to-ai-agents).
Meet the initial TSC and read about project stewardship on the
[governance page](../governance/).

## Get involved

[Try a reference implementation](../for-developers/),
[read the specifications](../docs/), or [make a contribution](../community/).
Project development takes place in the public
[agentnameservice GitHub organization](https://github.com/agentnameservice).
