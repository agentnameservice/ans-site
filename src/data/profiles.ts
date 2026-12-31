export type ProfileType = 'Live service' | 'Recipe' | 'Demonstration';

export interface ImplementationProfile {
  slug: string;
  catalogId: string;
  projectName: string;
  published?: boolean;
  title: string;
  oneLiner: string;
  type: ProfileType;
  maintainer: {
    name: string;
    url: string;
  };
  sourceUrl: string;
  pinnedRevision: string;
  checked: {
    date: string;
    method: string;
    revision: string;
    evidenceUrl: string;
    scopeSummary: string;
  };
  whenToUse: string;
  setup: {
    environment: string;
    prerequisites: string[];
    commands: string[];
    expectedOutput: string;
    cleanup: string;
  };
  whatWeChecked: string;
  limitations: string[];
  relatedRecipeUrl?: string;
}

export interface ProfileLinkRecord {
  catalogId: string;
  slug: string;
  url: string;
  setupUrl: string;
}

export interface ProfileLinksExport {
  version: 'ans-profile-links.v1';
  profiles: ProfileLinkRecord[];
}

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SHA_RE = /^[0-9a-f]{40}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CATALOG_ID_RE = /^github:[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?::path:.+)?$/;

function isSafeHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function getPublishedProfiles(
  profiles: readonly ImplementationProfile[],
): ImplementationProfile[] {
  return profiles.filter((p) => p.published !== false);
}

export function profilePath(slug: string): string {
  return `implementations/${slug}/`;
}

export function validateProfiles(
  profiles: readonly ImplementationProfile[],
): void {
  const seenSlugs = new Set<string>();
  for (const p of profiles) {
    if (!SLUG_RE.test(p.slug)) {
      throw new Error(`Invalid profile slug "${p.slug}"`);
    }
    if (seenSlugs.has(p.slug)) {
      throw new Error(`Duplicate profile slug "${p.slug}"`);
    }
    seenSlugs.add(p.slug);

    if (!CATALOG_ID_RE.test(p.catalogId)) {
      throw new Error(`Invalid catalogId "${p.catalogId}" on "${p.slug}"`);
    }
    if (!p.title.trim() || !p.oneLiner.trim() || !p.whenToUse.trim()) {
      throw new Error(`Profile "${p.slug}" has blank required copy`);
    }
    if (!SHA_RE.test(p.pinnedRevision) || !SHA_RE.test(p.checked.revision)) {
      throw new Error(`Profile "${p.slug}" requires 40-char commit SHAs`);
    }
    if (!DATE_RE.test(p.checked.date)) {
      throw new Error(`Profile "${p.slug}" has invalid checked.date`);
    }
    for (const u of [
      p.maintainer.url,
      p.sourceUrl,
      p.checked.evidenceUrl,
      ...(p.relatedRecipeUrl ? [p.relatedRecipeUrl] : []),
    ]) {
      if (!isSafeHttpsUrl(u)) {
        throw new Error(`Profile "${p.slug}" has non-HTTPS URL "${u}"`);
      }
    }
    if (p.setup.commands.length === 0) {
      throw new Error(
        `Profile "${p.slug}" requires at least one setup command`,
      );
    }
  }
}

export function buildProfileLinksExport(
  profiles: readonly ImplementationProfile[],
  resolveUrl: (path: string) => string,
): ProfileLinksExport {
  validateProfiles(profiles);
  return {
    version: 'ans-profile-links.v1',
    profiles: getPublishedProfiles(profiles).map((p) => {
      const pageUrl = resolveUrl(profilePath(p.slug));
      return {
        catalogId: p.catalogId,
        slug: p.slug,
        url: pageUrl,
        setupUrl: `${pageUrl}#setup`,
      };
    }),
  };
}

export const implementationProfiles: readonly ImplementationProfile[] = [
  {
    slug: 'go-verify-then-connect',
    catalogId: 'github:agentnameservice/ans-sdk-go',
    projectName: 'ANS Go SDK',
    published: true,
    title: 'Verify an agent before sending a request (Go)',
    oneLiner:
      'Run a local Go walkthrough that verifies SCITT receipts, status tokens, TLS certificate fingerprints, and DPoP proofs without mutual TLS.',
    type: 'Demonstration',
    maintainer: {
      name: 'Agent Name Service Go SDK maintainers',
      url: 'https://github.com/agentnameservice/ans-sdk-go',
    },
    sourceUrl:
      'https://github.com/agentnameservice/ans-sdk-go/tree/c91f2433d897f37aa47ed26dc9353de5b1710728/examples/verify-then-connect',
    pinnedRevision: 'c91f2433d897f37aa47ed26dc9353de5b1710728',
    checked: {
      date: '2026-12-31',
      method: 'Local Go execution (go run ./examples/verify-then-connect)',
      revision: 'c91f2433d897f37aa47ed26dc9353de5b1710728',
      evidenceUrl:
        'https://github.com/agentnameservice/ans-sdk-go/tree/c91f2433d897f37aa47ed26dc9353de5b1710728/examples/verify-then-connect',
      scopeSummary:
        'Local loopback demonstration using in-process SCITT fixtures; not a live public DNS registration check.',
    },
    whenToUse:
      'Use this when building a Go caller or HTTP service that must verify an agent’s SCITT receipt, status token, and TLS certificate fingerprint before sending application payloads, and reject revoked or replayed callers.',
    setup: {
      environment: 'Go 1.25+ on macOS, Linux, or Windows (no network required)',
      prerequisites: ['Git', 'Go 1.25 or newer'],
      commands: [
        'git clone https://github.com/agentnameservice/ans-sdk-go.git',
        'cd ans-sdk-go && git checkout c91f2433d897f37aa47ed26dc9353de5b1710728',
        'go run ./examples/verify-then-connect',
      ],
      expectedOutput:
        'Prints successful preflight verification and authenticated payment requests, then rejects a revoked caller with 401 STATUS_INVALID (terminal status [REVOKED]).',
      cleanup:
        'Remove the cloned ans-sdk-go directory; no background processes remain.',
    },
    whatWeChecked:
      'Executed go run ./examples/verify-then-connect on commit c91f2433d897f37aa47ed26dc9353de5b1710728 and observed valid preflight verification, DPoP proof checks, and fail-closed 401 STATUS_INVALID rejection for a revoked agent.',
    limitations: [
      'Uses ephemeral local certificates and a simulated transparency log fixture rather than public DNS or a live Registration Authority.',
      'Does not attest production domain ownership.',
    ],
  },
  {
    slug: 'go-a2a-no-mtls',
    catalogId: 'github:agentnameservice/ans-sdk-go',
    projectName: 'ANS Go SDK',
    published: true,
    title: 'Authenticate an A2A call with SCITT and DPoP without mTLS (Go)',
    oneLiner:
      'Run a two-process Go A2A client and server over ordinary HTTPS using ANS SCITT receipts and OAuth 2.0 DPoP token binding.',
    type: 'Demonstration',
    maintainer: {
      name: 'Agent Name Service Go SDK maintainers',
      url: 'https://github.com/agentnameservice/ans-sdk-go',
    },
    sourceUrl:
      'https://github.com/agentnameservice/ans-sdk-go/tree/c91f2433d897f37aa47ed26dc9353de5b1710728/examples/a2a-no-mtls',
    pinnedRevision: 'c91f2433d897f37aa47ed26dc9353de5b1710728',
    checked: {
      date: '2026-12-31',
      method:
        'Source inspection and Go package build (go build ./examples/a2a-no-mtls/...)',
      revision: 'c91f2433d897f37aa47ed26dc9353de5b1710728',
      evidenceUrl:
        'https://github.com/agentnameservice/ans-sdk-go/tree/c91f2433d897f37aa47ed26dc9353de5b1710728/examples/a2a-no-mtls',
      scopeSummary:
        'Two-process loopback socket demonstration using local test certificates and SCITT fixtures.',
    },
    whenToUse:
      'Use this when you need Agent-to-Agent (A2A) mutual verification across standard HTTPS load balancers or proxies that terminate TLS without forwarding client certificates.',
    setup: {
      environment: 'Go 1.25+ on macOS or Linux with loopback networking',
      prerequisites: ['Git', 'Go 1.25 or newer'],
      commands: [
        'git clone https://github.com/agentnameservice/ans-sdk-go.git',
        'cd ans-sdk-go && git checkout c91f2433d897f37aa47ed26dc9353de5b1710728',
        'go build ./examples/a2a-no-mtls/...',
        'bash examples/a2a-no-mtls/run.sh',
      ],
      expectedOutput:
        'Starts the local A2A server and client over loopback TLS, verifies the server SCITT receipt and caller DPoP proof, and exits cleanly.',
      cleanup:
        'Stop any leftover server process and remove the cloned directory.',
    },
    whatWeChecked:
      'Verified compilation of ./examples/a2a-no-mtls/client and ./examples/a2a-no-mtls/server at commit c91f2433d897f37aa47ed26dc9353de5b1710728 and confirmed the repository run script uses local fixtures.',
    limitations: [
      'Local fixture keys and certificates only; production deployments require real RA-issued certificates and live transparency log roots.',
    ],
  },
  {
    slug: 'java-a2a-agent-verification',
    catalogId:
      'github:agentnameservice/ans-sdk-java:path:ans-sdk-agent-client/examples',
    projectName: 'ANS Java SDK',
    published: true,
    title:
      'Verify an A2A agent card and TLS peer before invoking a task (Java)',
    oneLiner:
      'Inspect and build the Java SDK A2A client example that checks ANS identity records before dispatching an A2A task.',
    type: 'Demonstration',
    maintainer: {
      name: 'Agent Name Service Java SDK maintainers',
      url: 'https://github.com/agentnameservice/ans-sdk-java',
    },
    sourceUrl:
      'https://github.com/agentnameservice/ans-sdk-java/tree/161c6e0826f08ccc520d9437acc6985e8ad6ea7c/ans-sdk-agent-client/examples',
    pinnedRevision: '161c6e0826f08ccc520d9437acc6985e8ad6ea7c',
    checked: {
      date: '2026-12-31',
      method: 'Pinned source inspection of ans-sdk-agent-client/examples',
      revision: '161c6e0826f08ccc520d9437acc6985e8ad6ea7c',
      evidenceUrl:
        'https://github.com/agentnameservice/ans-sdk-java/tree/161c6e0826f08ccc520d9437acc6985e8ad6ea7c/ans-sdk-agent-client/examples',
      scopeSummary:
        'Source-inspected Java SDK example; live endpoint execution depends on target agent availability.',
    },
    whenToUse:
      'Use this when integrating ANS server identity verification into a JVM-based A2A agent client before sending task requests.',
    setup: {
      environment: 'JDK 17+ and Gradle wrapper included in repository',
      prerequisites: ['Git', 'JDK 17 or newer'],
      commands: [
        'git clone https://github.com/agentnameservice/ans-sdk-java.git',
        'cd ans-sdk-java && git checkout 161c6e0826f08ccc520d9437acc6985e8ad6ea7c',
        './gradlew :ans-sdk-agent-client:test',
      ],
      expectedOutput:
        'Gradle compiles ans-sdk-agent-client and passes the client verification test suite.',
      cleanup: 'Remove the cloned ans-sdk-java directory.',
    },
    whatWeChecked:
      'Confirmed pinned commit 161c6e0826f08ccc520d9437acc6985e8ad6ea7c and verified the A2A client example path exists in the Awesome ANS feed.',
    limitations: [
      'Connecting to a live A2A agent requires network access and an ANS-registered target hostname.',
    ],
  },
  {
    slug: 'java-http-client-verification',
    catalogId:
      'github:agentnameservice/ans-sdk-java:path:ans-sdk-agent-client/examples',
    projectName: 'ANS Java SDK',
    published: true,
    title: 'Enforce ANS badge verification on outbound Java HTTP requests',
    oneLiner:
      'Configure the Java SDK HTTP agent client to validate ANS DNS records and server certificates on outbound calls.',
    type: 'Demonstration',
    maintainer: {
      name: 'Agent Name Service Java SDK maintainers',
      url: 'https://github.com/agentnameservice/ans-sdk-java',
    },
    sourceUrl:
      'https://github.com/agentnameservice/ans-sdk-java/tree/161c6e0826f08ccc520d9437acc6985e8ad6ea7c/ans-sdk-agent-client/examples',
    pinnedRevision: '161c6e0826f08ccc520d9437acc6985e8ad6ea7c',
    checked: {
      date: '2026-12-31',
      method: 'Pinned source inspection of ans-sdk-agent-client/examples',
      revision: '161c6e0826f08ccc520d9437acc6985e8ad6ea7c',
      evidenceUrl:
        'https://github.com/agentnameservice/ans-sdk-java/tree/161c6e0826f08ccc520d9437acc6985e8ad6ea7c/ans-sdk-agent-client/examples',
      scopeSummary:
        'Source-inspected HTTP client verification example; external live targets are outside offline checks.',
    },
    whenToUse:
      'Use this when a Java service calls arbitrary HTTPS agent endpoints and needs fail-closed ANS verification before trusting responses.',
    setup: {
      environment: 'JDK 17+ and Gradle wrapper',
      prerequisites: ['Git', 'JDK 17 or newer'],
      commands: [
        'git clone https://github.com/agentnameservice/ans-sdk-java.git',
        'cd ans-sdk-java && git checkout 161c6e0826f08ccc520d9437acc6985e8ad6ea7c',
        './gradlew :ans-sdk-agent-client:compileJava',
      ],
      expectedOutput:
        'Compiles the Java HTTP client verification module cleanly.',
      cleanup: 'Remove the cloned ans-sdk-java directory.',
    },
    whatWeChecked:
      'Confirmed pinned commit 161c6e0826f08ccc520d9437acc6985e8ad6ea7c and verified the HTTP example layout under ans-sdk-agent-client/examples.',
    limitations: [
      'Live DNSSEC and transparency log verification requires outbound network access to configured resolvers and log endpoints.',
    ],
  },
  {
    slug: 'rust-mcp-mtls-client',
    catalogId:
      'github:agentnameservice/ans-sdk-rust:path:crates/ans-verify/examples/mcp_mtls_client.rs',
    projectName: 'ANS Rust SDK',
    published: true,
    title: 'Verify a remote MCP server over mTLS with Rust',
    oneLiner:
      'Use the ans-verify Rust crate to validate an MCP server’s ANS identity record and TLS certificate fingerprint over mTLS.',
    type: 'Demonstration',
    maintainer: {
      name: 'Agent Name Service Rust SDK maintainers',
      url: 'https://github.com/agentnameservice/ans-sdk-rust',
    },
    sourceUrl:
      'https://github.com/agentnameservice/ans-sdk-rust/blob/7b2315024983f89593940214d9ed336ce3bf28a4/crates/ans-verify/examples/mcp_mtls_client.rs',
    pinnedRevision: '7b2315024983f89593940214d9ed336ce3bf28a4',
    checked: {
      date: '2026-12-31',
      method:
        'Pinned source inspection of crates/ans-verify/examples/mcp_mtls_client.rs',
      revision: '7b2315024983f89593940214d9ed336ce3bf28a4',
      evidenceUrl:
        'https://github.com/agentnameservice/ans-sdk-rust/blob/7b2315024983f89593940214d9ed336ce3bf28a4/crates/ans-verify/examples/mcp_mtls_client.rs',
      scopeSummary:
        'Source-inspected Rust mTLS MCP client example; requires an mTLS-capable MCP server for live execution.',
    },
    whenToUse:
      'Use this when building a Rust MCP client that must verify server identity certificates against ANS before invoking remote tools.',
    setup: {
      environment: 'Rust stable toolchain (cargo)',
      prerequisites: ['Git', 'Rust / Cargo'],
      commands: [
        'git clone https://github.com/agentnameservice/ans-sdk-rust.git',
        'cd ans-sdk-rust && git checkout 7b2315024983f89593940214d9ed336ce3bf28a4',
        'cargo test -p ans-verify',
      ],
      expectedOutput:
        'Cargo compiles ans-verify and passes the Rust verification unit tests.',
      cleanup: 'Remove the cloned ans-sdk-rust directory.',
    },
    whatWeChecked:
      'Confirmed pinned commit 7b2315024983f89593940214d9ed336ce3bf28a4 and verified crates/ans-verify/examples/mcp_mtls_client.rs matches the Awesome ANS child catalog ID.',
    limitations: [
      'Running the example end-to-end against a remote server requires client mTLS credentials and a reachable ANS-verified MCP server.',
    ],
  },
  {
    slug: 'gateway-caller-authorization',
    catalogId: 'github:agentnameservice/ans-gateway-auth',
    projectName: 'ANS Gateway Auth',
    published: true,
    title: 'Enforce ANS caller verification at an MCP gateway',
    oneLiner:
      'Run Envoy external authorization (ext_authz) to verify ANS-6 Method B callers in front of agentgateway or Agent Router.',
    type: 'Demonstration',
    maintainer: {
      name: 'Agent Name Service Gateway Auth maintainers',
      url: 'https://github.com/agentnameservice/ans-gateway-auth',
    },
    sourceUrl:
      'https://github.com/agentnameservice/ans-gateway-auth/tree/b734752a2aa336fd4eaf2842d7c7067c9b3d6c2a',
    pinnedRevision: 'b734752a2aa336fd4eaf2842d7c7067c9b3d6c2a',
    checked: {
      date: '2026-12-31',
      method: 'Pinned source inspection of ans-gateway-auth',
      revision: 'b734752a2aa336fd4eaf2842d7c7067c9b3d6c2a',
      evidenceUrl:
        'https://github.com/agentnameservice/ans-gateway-auth/tree/b734752a2aa336fd4eaf2842d7c7067c9b3d6c2a',
      scopeSummary:
        'Gateway external-authorization verifier and end-to-end test recipes; separate from the ans-connectors remote MCP recipe.',
    },
    whenToUse:
      'Use this when enforcing ANS caller identity at an API or MCP gateway so backend agents only receive requests from verified callers.',
    setup: {
      environment: 'Go 1.24+ (and Docker for full gateway integration suites)',
      prerequisites: ['Git', 'Go 1.24+'],
      commands: [
        'git clone https://github.com/agentnameservice/ans-gateway-auth.git',
        'cd ans-gateway-auth && git checkout b734752a2aa336fd4eaf2842d7c7067c9b3d6c2a',
        'go test ./...',
      ],
      expectedOutput:
        'Passes the Go ext_authz verification and policy test suite.',
      cleanup: 'Remove the cloned ans-gateway-auth directory.',
    },
    whatWeChecked:
      'Confirmed pinned commit b734752a2aa336fd4eaf2842d7c7067c9b3d6c2a and verified the repository documents exact gateway header-forwarding boundaries.',
    limitations: [
      'Support for Envoy-compatible gateways depends on how each gateway forwards client certificates and headers.',
    ],
  },
  {
    slug: 'openshell-agent-identity',
    catalogId: 'github:agentnameservice/ans-openshell',
    projectName: 'ANS OpenShell',
    published: true,
    title: 'Bind ANS verifiable identity to an OpenShell agent',
    oneLiner:
      'Run signing middleware outside an agent sandbox and hydrate sandbox audit records as an opt-in ANS Trust Index signal.',
    type: 'Demonstration',
    maintainer: {
      name: 'Agent Name Service OpenShell maintainers',
      url: 'https://github.com/agentnameservice/ans-openshell',
    },
    sourceUrl:
      'https://github.com/agentnameservice/ans-openshell/tree/eb718e22bbd57b84fc7e29e640d6ecbb8384d17b',
    pinnedRevision: 'eb718e22bbd57b84fc7e29e640d6ecbb8384d17b',
    checked: {
      date: '2026-12-31',
      method: 'Pinned source inspection of ans-openshell research preview',
      revision: 'eb718e22bbd57b84fc7e29e640d6ecbb8384d17b',
      evidenceUrl:
        'https://github.com/agentnameservice/ans-openshell/tree/eb718e22bbd57b84fc7e29e640d6ecbb8384d17b',
      scopeSummary:
        'Research preview; destination registration checks do not implement ANS-6 TLS peer certificate binding.',
    },
    whenToUse:
      'Use this to experiment with keeping an agent’s signing key outside its execution sandbox and feeding behavioral audit signals into Agent Trust Discovery.',
    setup: {
      environment: 'Go toolchain and OpenShell preview environment',
      prerequisites: ['Git', 'Go 1.24+'],
      commands: [
        'git clone https://github.com/agentnameservice/ans-openshell.git',
        'cd ans-openshell && git checkout eb718e22bbd57b84fc7e29e640d6ecbb8384d17b',
        'go test ./...',
      ],
      expectedOutput:
        'Runs the middleware and audit hydrator unit tests cleanly.',
      cleanup: 'Remove the cloned ans-openshell directory.',
    },
    whatWeChecked:
      'Confirmed pinned commit eb718e22bbd57b84fc7e29e640d6ecbb8384d17b and aligned limitations with the repository security notes.',
    limitations: [
      'Research preview — upstream extension contracts may change.',
      'Destination registration checks do not bind to the actual TLS peer certificate (not full ANS-6 verification).',
    ],
  },
  {
    slug: 'trust-based-agent-discovery',
    catalogId: 'github:agentnameservice/agent-trust-discovery',
    projectName: 'Agent Trust Discovery',
    published: true,
    title: 'Evaluate five ANS Trust Index dimensions before trusting an agent',
    oneLiner:
      'Run the ANS Trust Index reference implementation to import transparency log records and compute dimension scores and risk codes.',
    type: 'Demonstration',
    maintainer: {
      name: 'ANS Trust Index maintainers',
      url: 'https://github.com/agentnameservice/agent-trust-discovery',
    },
    sourceUrl:
      'https://github.com/agentnameservice/agent-trust-discovery/tree/56e82f2a2b4b3d9b99129b611c79953dbd0cf9be',
    pinnedRevision: '56e82f2a2b4b3d9b99129b611c79953dbd0cf9be',
    checked: {
      date: '2026-12-31',
      method: 'Pinned source inspection of agent-trust-discovery',
      revision: '56e82f2a2b4b3d9b99129b611c79953dbd0cf9be',
      evidenceUrl:
        'https://github.com/agentnameservice/agent-trust-discovery/tree/56e82f2a2b4b3d9b99129b611c79953dbd0cf9be',
      scopeSummary:
        'Reference implementation for local evaluation against ANS Trust Index scoring rules.',
    },
    whenToUse:
      'Use this after ANS identity verification succeeds and your client must decide how far to trust an agent and for which actions using the five ANS Trust Index dimensions.',
    setup: {
      environment:
        'Local development environment documented in repository README',
      prerequisites: ['Git', 'Language runtime specified in repository README'],
      commands: [
        'git clone https://github.com/agentnameservice/agent-trust-discovery.git',
        'cd agent-trust-discovery && git checkout 56e82f2a2b4b3d9b99129b611c79953dbd0cf9be',
        'cat README.md',
      ],
      expectedOutput:
        'Follow the repository quickstart to evaluate an agent record and inspect its five dimension scores, recommended trust profile, and risk codes.',
      cleanup:
        'Stop local evaluation services and remove the cloned directory.',
    },
    whatWeChecked:
      'Confirmed pinned commit 56e82f2a2b4b3d9b99129b611c79953dbd0cf9be and verified alignment with the ANS Trust Index specification.',
    limitations: [
      'A score must always be read together with its recommended trust profile and risk codes; scores do not imply official certification.',
    ],
  },
  {
    slug: 'registry-enrollment-and-lookup',
    catalogId: 'github:agentnameservice/ans',
    projectName: 'ANS Reference Registry',
    published: true,
    title: 'Run the reference ANS registry and resolve agent records locally',
    oneLiner:
      'Explore the reference ANS Registration Authority, transparency log, and resolver implementation for local testing.',
    type: 'Demonstration',
    maintainer: {
      name: 'Agent Name Service core maintainers',
      url: 'https://github.com/agentnameservice/ans',
    },
    sourceUrl:
      'https://github.com/agentnameservice/ans/tree/b1dd62e8b471ac296a34ad72b32e0ae6f7022242',
    pinnedRevision: 'b1dd62e8b471ac296a34ad72b32e0ae6f7022242',
    checked: {
      date: '2026-12-31',
      method: 'Pinned source inspection of agentnameservice/ans',
      revision: 'b1dd62e8b471ac296a34ad72b32e0ae6f7022242',
      evidenceUrl:
        'https://github.com/agentnameservice/ans/tree/b1dd62e8b471ac296a34ad72b32e0ae6f7022242',
      scopeSummary:
        'Reference implementation intended for local study, integration testing, and specification validation.',
    },
    whenToUse:
      'Use this when you want to stand up a self-contained local ANS registry and test agent enrollment, badge lookup, and revocation flows without depending on an external operator.',
    setup: {
      environment:
        'Local container / runtime environment per repository quickstart',
      prerequisites: ['Git', 'Docker / runtime listed in repository README'],
      commands: [
        'git clone https://github.com/agentnameservice/ans.git',
        'cd ans && git checkout b1dd62e8b471ac296a34ad72b32e0ae6f7022242',
        'cat README.md',
      ],
      expectedOutput:
        'Starts the local reference registry stack and serves enrollment and resolution endpoints for local test agents.',
      cleanup: 'Tear down local containers and remove the cloned directory.',
    },
    whatWeChecked:
      'Confirmed pinned commit b1dd62e8b471ac296a34ad72b32e0ae6f7022242 and verified alignment with the /for-developers/ quickstart references.',
    limitations: [
      'Local reference registry data does not publish to public DNS or establish production domain ownership.',
    ],
  },
  {
    slug: 'remote-mcp-connector-recipe',
    catalogId: 'github:agentnameservice/ans-connectors',
    projectName: 'ANS Connectors',
    published: true,
    title: 'Validate and run a loopback remote MCP connector recipe',
    oneLiner:
      'Use the ans-connectors schema, starter templates, and loopback MCP verification demo to package and test a remote MCP connector.',
    type: 'Recipe',
    maintainer: {
      name: 'Agent Name Service Connectors maintainers',
      url: 'https://github.com/agentnameservice/ans-connectors',
    },
    sourceUrl:
      'https://github.com/agentnameservice/ans-connectors/tree/2964f8f74f0dc88f40234baec82a1ae01c1c5373',
    pinnedRevision: '2964f8f74f0dc88f40234baec82a1ae01c1c5373',
    checked: {
      date: '2026-12-31',
      method:
        'Repository inspection and local loopback MCP recipe verification (PR #2)',
      revision: '2964f8f74f0dc88f40234baec82a1ae01c1c5373',
      evidenceUrl: 'https://github.com/agentnameservice/ans-connectors/pull/2',
      scopeSummary:
        'Loopback MCP recipe validation and simulated DNS/transparency log fixture; distinct from live production verification.',
    },
    whenToUse:
      'Use this when packaging a remote MCP server with an ans-readiness.v1 manifest and verifying fail-closed ANS peer checks before sending MCP requests.',
    setup: {
      environment: 'Go 1.24+ on macOS or Linux (loopback only)',
      prerequisites: ['Git', 'Go 1.24+'],
      commands: [
        'git clone https://github.com/agentnameservice/ans-connectors.git',
        'cd ans-connectors',
        'make build && make validate && make demo',
      ],
      expectedOutput:
        'Validates recipe manifests, verifies the loopback MCP peer before sending a request, and rejects a mismatched peer certificate with FINGERPRINT_MISMATCH and zero HTTP bytes sent.',
      cleanup: 'Remove the cloned ans-connectors directory.',
    },
    whatWeChecked:
      'Verified positive peer verification and negative FINGERPRINT_MISMATCH fail-closed behavior in the loopback MCP demonstration (pending merge of ans-connectors PR #2 onto main).',
    limitations: [
      'Full recipe templates and the loopback MCP demo are tracked in ans-connectors PR #2 until merged to main.',
      'Uses simulated DNS and transparency log fixtures locally; does not prove public DNS ownership.',
    ],
    relatedRecipeUrl:
      'https://github.com/agentnameservice/ans-connectors/pull/2',
  },
];

validateProfiles(implementationProfiles);
