---
layout: ../layouts/ContentPage.astro
title: Get started
eyebrow: Get started
heading: Get started with ANS and the ANS Trust Index.
description: Run both reference implementations locally, then build ANS verification and ANS Trust Index evaluation into your application.
---

## Choose a starting point

- **Explore ANS:** run the [ANS quickstart](#ans-quickstart) to register an agent
  and verify its receipt on your machine.
- **Explore the ANS Trust Index:** run the
  [ANS Trust Index quickstart](#ans-trust-index-quickstart) to score a set of
  sample agents and read how each score was reached.
- **Build with ANS:** [use an existing registry](#build-with-ans) through the
  [CLI](https://github.com/agentnameservice/ans-sdk-go#cli-quickstart), an SDK,
  or a [gateway verifier](https://github.com/agentnameservice/ans-gateway-auth).
- **Build with the ANS Trust Index:**
  [query a trust index and apply its evaluations](#build-with-the-ans-trust-index)
  when you decide how far to trust an agent.
- **Already built something?**
  [Share an integration, suggest a catalog listing, or improve a setup example](#contribute-an-integration).

## ANS quickstart

The Go reference implementation includes a Registration Authority, Transparency
Log, offline verifier, and development DNS server. The demo registers an agent and
verifies a SCITT receipt locally.

**Prerequisites:** Git, Make, Go 1.26+, OpenSSL, curl, and jq. Check the
[reference quickstart](https://github.com/agentnameservice/ans#quickstart-60-seconds)
for current requirements.

```sh
git clone https://github.com/agentnameservice/ans
cd ans
make build
scripts/demo/start.sh
scripts/demo/run-lifecycle.sh
```

Look for `VERIFIED` in the offline-verification stage. While the services are
running, you can browse their API explorers:

- Registration Authority: [localhost:18080/docs](http://localhost:18080/docs)
- Transparency Log: [localhost:18081/docs](http://localhost:18081/docs)

Stop the demo afterward:

```sh
scripts/demo/stop.sh
```

**Local development only:** the default demo uses development keys and a `noop`
DNS verifier. A passing receipt check does not test public DNS, production
certificate issuance, or a live deployment. Follow the
[local DNS testing guide](https://github.com/agentnameservice/ans#local-dns-testing-with-ans-dns)
to exercise DNS validation.

## ANS Trust Index quickstart

Agent Trust Discovery is the ANS Trust Index reference implementation. It runs a
trust index server, plus a small tool that loads sample agents and observations
into it. The demo then walks through the server's read API.

**Prerequisites:** Git, Make, Go 1.26+, Bash, curl, and Python 3. Check the
[reference quickstart](https://github.com/agentnameservice/agent-trust-discovery#quickstart-offline-deterministic)
for current requirements.

```sh
git clone https://github.com/agentnameservice/agent-trust-discovery
cd agent-trust-discovery
make demo
```

The walkthrough lists the sample agents and searches them. It then shows one
agent's full evaluation: five dimension scores, a recommended profile, risk
factors, and each signal's score with its explanation. Next it changes one
observation and scores the agent again. The identity score rises, a risk factor
clears, and the recommended profile is promoted. The remaining stops show drift
in a certificate fingerprint and in a DNS record, compare two scoring profiles,
and end with a summary table of every agent.

The server stops by itself when the walkthrough finishes, so there is no stop
command. The demo makes no live network probes. The first build downloads Go
modules.

**Local development only:** the demo configuration disables admin authentication
and listens on port 8080 on all network interfaces. Run it only on a machine and
network you trust, with that port free. The default configuration requires an
admin key.

**What it does not do yet:** Agent Trust Discovery is a reference implementation,
not production.

- It scores integrity and identity, and reports 0 for solvency, behavior, and
  safety.
- Its recommended profile is computed from the scored dimensions only, so
  `FIDUCIARY` there says nothing about solvency, behavior, or safety.
- It does not verify the signatures of the records it imports, so an unverified
  observation can raise a score. The specification does not allow that.
- It returns an unsigned evaluation with no expiry. The signed-credential
  evaluation endpoint in the specification is not implemented.
- It does not accept Trust Manifests. It scores observations posted to its own
  import API.

See the [project status](https://github.com/agentnameservice/agent-trust-discovery#status)
for what is deferred.

## Build with ANS

### Use the CLI

`ans-cli` provides registration, discovery, certificate management, and
Transparency Log queries without writing application code. It is available for
macOS, Linux, and Windows.

Start with the [CLI quickstart in the Go SDK README](https://github.com/agentnameservice/ans-sdk-go#cli-quickstart).
For installation alternatives, configuration, and command flags, see the
[full CLI guide](https://github.com/agentnameservice/ans-sdk-go/blob/main/cmd/ans-cli/README.md).

Before registering an agent with a hosted registry, have:

- An agent domain and access to publish its required DNS records.
- The registry API URL and a credential accepted by that operator.
- Your agent's endpoint details and any protocol metadata it publishes.
- The separate Transparency Log URL when using commands such as `badge`.

Configure `ANS_BASE_URL` and `ANS_TRANSPARENCY_URL` for the selected environment.
Use the CLI's documented environment-variable, token-file, or stdin support for
credentials. Follow the registry's returned DNS requirements and confirm that the
registration becomes `ACTIVE`.

### Choose an SDK

- [Go SDK and CLI](https://github.com/agentnameservice/ans-sdk-go): registry and
  transparency clients, verification, and command-line tools.
- [Rust libraries](https://github.com/agentnameservice/ans-sdk-rust): API clients,
  shared types, and verification libraries with rustls support.
- [Java SDK](https://github.com/agentnameservice/ans-sdk-java): registration,
  discovery, cryptography, and agent client modules.

Use each project's installation guide and release notes for its supported features
and versions. The SDKs have different APIs and coverage.

### Integrate verification

1. **Choose your authority and trust roots.** Configure Registration Authority
   and Transparency Log endpoints explicitly. Decide which log keys and identities
   your application trusts.
2. **Register and publish.** Prove control of your domain, complete the certificate
   workflow, publish the DNS records returned by your RA, and wait for activation.
3. **Verify peers and authenticate callers.** Follow the ANS-6 procedures for
   certificates, identity, status, and possession. Select mTLS or DPoP for your
   topology and your implementation's capabilities.
4. **Apply authorization.** Map the authenticated identity to permitted actions.
   Test expiration, revocation, replay rejection, certificate rotation, and
   unavailable verification evidence.

### Follow a working example

- [Java protocol examples](https://github.com/agentnameservice/ans-sdk-java/tree/main/ans-sdk-agent-client/examples)
  cover A2A, MCP, and HTTP clients and services.
- [Go DPoP example](https://github.com/agentnameservice/ans-sdk-go/tree/main/examples/a2a-no-mtls)
  demonstrates application-layer proof of possession.
- [Rust MCP client](https://github.com/agentnameservice/ans-sdk-rust/blob/main/crates/ans-verify/examples/mcp_mtls_client.rs)
  demonstrates MCP over mTLS.
- [Gateway authentication](https://github.com/agentnameservice/ans-gateway-auth)
  includes recipes for agentgateway and Agent Router.

Review each example's configuration and coverage before deployment. Use the
[OpenAPI definitions and schemas](https://github.com/agentnameservice/ans-spec/tree/spec-v0.1/api)
from the [ANS release you target](../docs/). The working draft on `main` may
include unreleased changes.

## Build with the ANS Trust Index

### Query a trust index

Agent Trust Discovery serves a search endpoint and an agent detail endpoint. The
detail response embeds the trust evaluation. Its
[API contract](https://github.com/agentnameservice/agent-trust-discovery/blob/main/spec/api-spec-search.yaml)
defines both endpoints.

No SDK includes a trust evaluation client yet. The specification's
[Trust Evaluation API](https://github.com/agentnameservice/trust-index-spec/blob/spec-v0.1/TRUST_INDEX_SPEC.md#7-trust-evaluation-api)
is the contract a conforming trust index exposes.

Agent Trust Discovery returns unsigned evaluations, so it cannot pass the
verification steps below. Use it to learn the response shape, not to make
delegation decisions.

### Apply an evaluation

1. **Authenticate the peer first.** Complete ANS authentication. A trust
   evaluation is not authentication.
2. **Choose the trust index you rely on.** Two providers may score the same agent
   differently, so decide whose evaluations you accept and pin its signing key.
   Query it over HTTPS.
3. **Verify the evaluation.** Check its signature against that key. Reject it if
   it has expired or names a different agent than the one you authenticated.
4. **Read the whole evaluation.** Use the five dimension scores, the recommended
   profile, and the risk factors together, and set your own thresholds per action.
5. **Decide what happens without one.** When you cannot get a valid evaluation,
   deny the action or drop to your lowest privilege.

### Extend scoring

Agent Trust Discovery documents two extension contracts:

- [Define a signal](https://github.com/agentnameservice/agent-trust-discovery/blob/main/docs/extending-signals.md)
  by implementing the signal interface, registering it in the server, and giving
  it a weight in a scoring profile.
- [Supply a signal source](https://github.com/agentnameservice/agent-trust-discovery/blob/main/docs/extending-signal-sources.md)
  with any process that posts observations to the documented import contract. The
  server does not change.

### Follow a scoring example

- The [Agent Trust Discovery walkthrough script](https://github.com/agentnameservice/agent-trust-discovery/blob/main/scripts/demo/walkthrough.sh)
  queries the read API with curl and prints each evaluation.
- The [OpenShell integration](https://github.com/agentnameservice/ans-openshell)
  includes a hydrator that turns sandbox audit records into an opt-in behavior
  signal that Agent Trust Discovery can import.

Review each example's configuration and coverage before deployment.

## Contribute an integration

Have a working integration? Share the public source, the versions you tested,
and the steps someone else can follow. Include a test that shows what happens
when identity verification fails, and keep credentials and private keys out of
public submissions. The
[community integration guidance](../community/#share-an-integration) explains
what to include and where maintainers review it.

- **Suggest a catalog listing:** propose a one-line edit to `README.md` in
  [Awesome ANS](https://github.com/agentnameservice/awesome-ans) and follow its
  [contribution guide](https://github.com/agentnameservice/awesome-ans/blob/main/CONTRIBUTING.md)
  to regenerate `catalog.json` rather than editing the generated feed by hand.
- **Follow reusable connector recipes:** check ongoing work in
  [ANS Connectors](https://github.com/agentnameservice/ans-connectors)
  (work in progress; use the
  [community integration route](../community/#share-an-integration) to share a
  working integration today).
- **Improve the specifications:** report an ambiguity or propose an extension
  through the [community contribution guide](../community/#start-with-a-contribution)
  for ANS or the ANS Trust Index.

Keep the evidence scope distinct: a catalog listing records a documented
integration, which is separate from a tested setup recipe, live identity
verification, or a verified client connection. No readiness score, badge, or
vendor-specific registration is required to contribute.

## Get help

Report reproducible problems in the relevant repository. For ANS, use the
[specification](https://github.com/agentnameservice/ans-spec/issues),
[reference implementation](https://github.com/agentnameservice/ans/issues),
[CLI and Go SDK](https://github.com/agentnameservice/ans-sdk-go/issues), or the
[SDK or integration you are using](../ecosystem/). For the ANS Trust Index, use the
[specification](https://github.com/agentnameservice/trust-index-spec/issues) or
[Agent Trust Discovery](https://github.com/agentnameservice/agent-trust-discovery/issues).
Include the version, operating system, command or minimal example, and error
message. Remove credentials and private keys before sharing logs.
