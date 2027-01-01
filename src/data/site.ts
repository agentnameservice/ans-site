export const organization = 'https://github.com/agentnameservice';
export const ansSpecification = `${organization}/ans-spec`;
export const trustIndexSpecification = `${organization}/trust-index-spec`;
export const trustDiscovery = `${organization}/agent-trust-discovery`;
export const governance = `${organization}/governance`;

const ansTag = 'spec-v0.1';
const trustIndexTag = 'spec-v0.1';
const ansTree = `${ansSpecification}/tree/${ansTag}`;
export const ansFiles = `${ansSpecification}/blob/${ansTag}`;
const ansApi = `https://raw.githubusercontent.com/agentnameservice/ans-spec/${ansTag}/api`;
export const trustIndexDocument = `${trustIndexSpecification}/blob/${trustIndexTag}/TRUST_INDEX_SPEC.md`;

export const keywords = [
  'Agent identity',
  'AI identity',
  'AI agent identity',
  'agent discovery',
  'agent authentication',
  'Agent Name Service',
  'ANS',
  'agent trust',
  'trust evaluation',
  'ANS Trust Index',
];

export const url = (path: string) =>
  `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;

export const navigation = [
  { label: 'Overview', path: '' },
  { label: 'Get started', path: 'for-developers/' },
  { label: 'Documentation', path: 'docs/' },
  { label: 'Implementations', path: 'ecosystem/' },
  { label: 'Community', path: 'community/' },
  { label: 'Governance', path: 'governance/' },
  { label: 'News', path: 'news/' },
];

const specs = [
  {
    id: 'ANS-0',
    title: 'Identity',
    description:
      'Domain control, proof of key possession, and optional Verified Identities.',
    file: 'ans-0-identity-anchor.md',
  },
  {
    id: 'ANS-1',
    title: 'Registration',
    description:
      'Registration, activation, renewal, and revocation. Deprecation is a reserved state.',
    file: 'ans-1-registration.md',
  },
  {
    id: 'ANS-2',
    title: 'Versioned naming',
    description:
      'ANS names and the certificates that bind an identity to a version.',
    file: 'ans-2-versioned-naming.md',
  },
  {
    id: 'ANS-3',
    title: 'DNS publication',
    description:
      'Discovery profiles, badge records, and optional DANE bindings.',
    file: 'ans-3-dns-publication.md',
  },
  {
    id: 'ANS-4',
    title: 'Transparency',
    description:
      'Signed lifecycle events, SCITT receipts, and verifiable log history.',
    file: 'ans-4-transparency.md',
  },
  {
    id: 'ANS-5',
    title: 'Integrity monitoring',
    description:
      'Periodic verification and reports about changes to registered artifacts.',
    file: 'ans-5-integrity-monitoring.md',
  },
  {
    id: 'ANS-6',
    title: 'Agent authentication',
    description:
      'Peer identity, current status, and possession through mTLS or DPoP.',
    file: 'ans-6-agent-authentication.md',
  },
];

interface Layer {
  id: string;
  title: string;
  description: string;
  file: string;
}

export interface Link {
  label: string;
  href: string;
}

export interface Part {
  id: string;
  title: string;
  description: string;
  href: string;
}

export interface Resource {
  title: string;
  description: string;
  links: Link[];
}

export interface ReferenceImplementation {
  name: string;
  repository: string;
  summary: string;
  description: string;
  status: string;
  quickstart: string;
}

export const resourceCategories = [
  { id: 'api', label: 'API and schemas' },
  { id: 'examples', label: 'Worked examples' },
  { id: 'profiles', label: 'Profiles' },
  { id: 'security', label: 'Security' },
] as const;

export type ResourceCategory = (typeof resourceCategories)[number]['id'];

export interface Specification {
  name: string;
  question: string;
  summary: string;
  document: Link;
  parts: Part[];
  resources: Record<ResourceCategory, Resource>;
  implementation: ReferenceImplementation;
}

export const specifications: Specification[] = [
  {
    name: 'ANS',
    question: 'Who is this agent?',
    summary:
      'Agent Name Service defines how an agent registers a domain-anchored identity, publishes it for discovery, and proves it to a peer.',
    document: {
      label: `Read ANS ${ansTag}`,
      href: `${ansTree}/spec`,
    },
    parts: specs.map((spec: Layer) => ({
      id: spec.id,
      title: spec.title,
      description: spec.description,
      href: `${ansFiles}/spec/${spec.file}`,
    })),
    resources: {
      api: {
        title: 'Registration and transparency',
        description:
          'Machine-readable OpenAPI definitions for the Registration Authority and Transparency Log, plus the V2 event schemas.',
        links: [
          {
            label: 'Registration API (YAML)',
            href: `${ansApi}/api-spec-v2.yaml`,
          },
          {
            label: 'Transparency Log API (YAML)',
            href: `${ansApi}/api-spec-tl-v2.yaml`,
          },
          {
            label: 'Event and response schemas',
            href: `${ansTree}/api`,
          },
        ],
      },
      examples: {
        title: 'Follow the artifacts',
        description:
          'Read registration, transparency, integrity-monitoring, and authentication examples alongside their specifications.',
        links: [
          {
            label: 'Protocol examples',
            href: `${ansTree}/spec/examples`,
          },
          {
            label: 'ans reference implementation',
            href: `${organization}/ans`,
          },
        ],
      },
      profiles: {
        title: 'Discovery and identity',
        description:
          'DNS publication profiles define discovery records. Optional identity profiles define additional proofs and their verification requirements.',
        links: [
          {
            label: 'Discovery profiles',
            href: `${ansTree}/spec/discovery-profiles`,
          },
          {
            label: 'Identity profiles',
            href: `${ansTree}/spec/identity-profiles`,
          },
        ],
      },
      security: {
        title: 'Review the ANS assumptions',
        description:
          'The MAESTRO analysis maps threats and mitigations across the architecture. Each protocol layer also includes its security considerations.',
        links: [
          {
            label: 'Security analysis',
            href: `${ansFiles}/MAESTRO.md`,
          },
          {
            label: 'Report a vulnerability',
            href: `${ansSpecification}/blob/main/SECURITY.md`,
          },
        ],
      },
    },
    implementation: {
      name: 'Registration Authority and Transparency Log',
      repository: `${organization}/ans`,
      summary:
        'A runnable registration lifecycle, transparency log, and offline verifier.',
      description:
        'A Go implementation of the registration lifecycle and transparency services, with local demos and an offline verifier. Run it to understand the protocol or evaluate your own deployment.',
      status:
        'Reference implementation. The local demo uses development keys and skips public DNS checks.',
      quickstart: 'for-developers/#ans-quickstart',
    },
  },
  {
    name: 'ANS Trust Index',
    question: 'How far should I trust it?',
    summary:
      'The ANS Trust Index defines the five dimensions a trust index scores a registered agent on and the signed evaluation it returns.',
    document: {
      label: `Read ANS Trust Index ${trustIndexTag}`,
      href: trustIndexDocument,
    },
    parts: [
      {
        id: '§1',
        title: 'Introduction',
        description:
          'Purpose, terminology, conformance levels, and how it uses ANS records.',
        href: `${trustIndexDocument}#1-introduction`,
      },
      {
        id: '§2',
        title: 'Trust model',
        description:
          'Five dimensions, the Trust Vector, recommended profiles, and signal decay.',
        href: `${trustIndexDocument}#2-trust-model`,
      },
      {
        id: '§3',
        title: 'Trust Manifest',
        description:
          'Required and optional fields, signal blocks, and signal versioning.',
        href: `${trustIndexDocument}#3-trust-manifest`,
      },
      {
        id: '§4',
        title: 'Credential formats',
        description:
          'X.509 certificates, Verifiable Credentials, zero-knowledge proofs, and delegation.',
        href: `${trustIndexDocument}#4-credential-formats`,
      },
      {
        id: '§5',
        title: 'Identity model',
        description: 'Identity grades, principal binding, and inherited trust.',
        href: `${trustIndexDocument}#5-identity-model`,
      },
      {
        id: '§6',
        title: 'Verification tiers',
        description: 'Bronze, Silver, and Gold checks a verifier can perform.',
        href: `${trustIndexDocument}#6-verification-tiers`,
      },
      {
        id: '§7',
        title: 'Trust Evaluation API',
        description: 'Request and response formats, freshness, and caching.',
        href: `${trustIndexDocument}#7-trust-evaluation-api`,
      },
      {
        id: '§8',
        title: 'Federation',
        description:
          'Portable manifests, negative reputation sharing, and dispute resolution.',
        href: `${trustIndexDocument}#8-federation`,
      },
      {
        id: '§9',
        title: 'Security considerations',
        description: 'Threat model, quantum resistance, and liability.',
        href: `${trustIndexDocument}#9-security-considerations`,
      },
    ],
    resources: {
      api: {
        title: 'Evaluation and manifest',
        description:
          'The Trust Evaluation API and the two normative JSON Schemas: the Trust Manifest a trust index accepts and the evaluation it returns.',
        links: [
          {
            label: 'Trust Evaluation API',
            href: `${trustIndexDocument}#7-trust-evaluation-api`,
          },
          {
            label: 'Trust Manifest schema',
            href: `${trustIndexDocument}#appendix-a-full-trust-manifest-json-schema-normative`,
          },
          {
            label: 'Evaluation payload schema',
            href: `${trustIndexDocument}#appendix-b-trust-evaluation-payload-schema-normative`,
          },
        ],
      },
      examples: {
        title: 'Follow a scored agent',
        description:
          'Agent Trust Discovery, the reference implementation, walks through scoring a set of sample agents and documents its search API and its extension points.',
        links: [
          {
            label: 'Agent Trust Discovery walkthrough',
            href: `${trustDiscovery}#quickstart-offline-deterministic`,
          },
          {
            label: 'Agent Trust Discovery search API',
            href: `${trustDiscovery}/blob/main/spec/api-spec-search.yaml`,
          },
          {
            label: 'Agent Trust Discovery signal guides',
            href: `${trustDiscovery}/tree/main/docs`,
          },
        ],
      },
      profiles: {
        title: 'Profiles and signals',
        description:
          'Recommended profiles classify what an agent is suited for. Signal versioning defines how new signal types enter and old ones retire.',
        links: [
          {
            label: 'Recommended profiles',
            href: `${trustIndexDocument}#23-recommended-profiles`,
          },
          {
            label: 'Signal versioning',
            href: `${trustIndexDocument}#34-signal-versioning-lifecycle`,
          },
        ],
      },
      security: {
        title: 'Review the trust model assumptions',
        description:
          'The security considerations cover the threat model for a trust index, from signing key compromise to review manipulation.',
        links: [
          {
            label: 'Security considerations',
            href: `${trustIndexDocument}#9-security-considerations`,
          },
          {
            label: 'Report a vulnerability',
            href: `${trustIndexSpecification}/blob/main/SECURITY.md`,
          },
        ],
      },
    },
    implementation: {
      name: 'Agent Trust Discovery',
      repository: trustDiscovery,
      summary:
        'A runnable trust index that scores registered agents and explains every score.',
      description:
        'A Go reference implementation of a trust index. It indexes registered agents, scores them from imported observations, and serves the result through a search API with an explanation for each signal.',
      status:
        'Reference implementation, not production. It scores two of the five dimensions and returns unsigned evaluations.',
      quickstart: 'for-developers/#ans-trust-index-quickstart',
    },
  },
];

export const sdks = [
  {
    name: 'Go',
    repo: 'ans-sdk-go',
    detail: 'Registry and transparency clients, verification, and the ANS CLI.',
    label: 'SDK + CLI',
  },
  {
    name: 'Rust',
    repo: 'ans-sdk-rust',
    detail:
      'API clients, shared types, and verification libraries with rustls support.',
    label: 'SDK',
  },
  {
    name: 'Java',
    repo: 'ans-sdk-java',
    detail: 'Registration, discovery, cryptography, and agent client modules.',
    label: 'SDK',
  },
];
