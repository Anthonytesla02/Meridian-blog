import type {
  Article,
  Author,
  Category,
  PublishingCatalog,
  RedirectRule,
  SeoConfig,
  SiteSettings,
  Tag,
} from '../types/publishing';

const SEED_NOW = '2026-12-05T09:00:00.000Z';

export const SEED_CATEGORIES: Category[] = [
  {
    id: 'cat-technology',
    name: 'Technology',
    slug: 'technology',
    description: 'Reporting on semiconductor supply chains, open computing standards, and critical digital infrastructure.',
    seoTitle: 'Technology & Compute Systems',
    seoDescription: 'In-depth journalism on European silicon fabs, open-source infrastructure, and hardware sovereignty.',
    sortOrder: 1,
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'cat-policy',
    name: 'Policy',
    slug: 'policy',
    description: 'Analysis of industrial regulation, public procurement reform, and cross-border governance.',
    seoTitle: 'Civic & Industrial Policy',
    seoDescription: 'Structural reporting on energy regulation, municipal finance, and digital public procurement.',
    sortOrder: 2,
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'cat-climate',
    name: 'Climate',
    slug: 'climate',
    description: 'Field dispatches on grid-scale energy storage, transmission corridors, and industrial decarbonization.',
    seoTitle: 'Climate & Grid Engineering',
    seoDescription: 'Evidence-led coverage of long-duration energy storage, high-voltage grids, and clean industrial heat.',
    sortOrder: 3,
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'cat-culture',
    name: 'Culture',
    slug: 'culture',
    description: 'Essays on civic architecture, public archives, urban mobility, and the preservation of shared knowledge.',
    seoTitle: 'Urban Culture & Civic Design',
    seoDescription: 'Essays and criticism examining public libraries, municipal transit design, and architectural heritage.',
    sortOrder: 4,
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
];

export const SEED_TAGS: Tag[] = [
  { id: 'tag-semiconductors', name: 'Semiconductors', slug: 'semiconductors', description: 'Lithography, fabs, and chip packaging.', createdAt: SEED_NOW, updatedAt: SEED_NOW },
  { id: 'tag-grid-storage', name: 'Grid Storage', slug: 'grid-storage', description: 'Thermal and chemical long-duration storage.', createdAt: SEED_NOW, updatedAt: SEED_NOW },
  { id: 'tag-urban-rail', name: 'Urban Rail', slug: 'urban-rail', description: 'Tramways, commuter rail, and municipal transit.', createdAt: SEED_NOW, updatedAt: SEED_NOW },
  { id: 'tag-open-archives', name: 'Open Archives', slug: 'open-archives', description: 'Civic libraries and digital preservation.', createdAt: SEED_NOW, updatedAt: SEED_NOW },
  { id: 'tag-industrial-policy', name: 'Industrial Policy', slug: 'industrial-policy', description: 'Public capital and supply-chain resilience.', createdAt: SEED_NOW, updatedAt: SEED_NOW },
  { id: 'tag-civic-tech', name: 'Civic Tech', slug: 'civic-tech', description: 'Digital public infrastructure and open records.', createdAt: SEED_NOW, updatedAt: SEED_NOW },
];

export const SEED_AUTHORS: Author[] = [
  {
    id: 'author-elena-rostova',
    name: 'Elena Rostova',
    slug: 'elena-rostova',
    role: 'Editor-in-Chief',
    bio: 'Elena Rostova covers European semiconductor manufacturing, public capital allocation, and industrial resilience. Previously a technology correspondent in Zurich and Brussels, she founded Meridian Review to bring technical rigor to civic journalism.',
    avatarUrl: '/src/assets/images/author_elena_rostova_1796664437195.jpg',
    avatarAlt: 'Portrait of Elena Rostova, Editor-in-Chief at Meridian Review',
    expertise: 'Semiconductors, Industrial Policy, Cleanroom Supply Chains',
    socialX: 'https://x.com/elenarostova',
    socialLinkedin: 'https://www.linkedin.com/in/elena-rostova',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'author-marcus-vance',
    name: 'Marcus Vance',
    slug: 'marcus-vance',
    role: 'Senior Infrastructure Correspondent',
    bio: 'Marcus Vance reports on long-duration grid storage, metropolitan rail networks, and municipal climate adaptation across Northern Europe. His work examines how zoning, procurement, and engineering constraints shape public infrastructure.',
    avatarUrl: '/src/assets/images/author_marcus_vance_1796664438115.jpg',
    avatarAlt: 'Portrait of Marcus Vance, Senior Infrastructure Correspondent',
    expertise: 'Energy Grids, Urban Transit, Civic Architecture',
    socialX: 'https://x.com/marcusvance',
    socialLinkedin: 'https://www.linkedin.com/in/marcus-vance',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
];

export const SEED_ARTICLES: Article[] = [
  {
    id: 'art-sovereign-silicon-roadmap',
    title: 'Inside Europe’s Quiet Bet on Specialized Foundry Silicon',
    slug: 'europe-sovereign-silicon-roadmap',
    excerpt:
      'Rather than chasing sub-2nm smartphone processors, European cleanrooms are quietly locking down automotive power electronics, photonics, and industrial sensor capacity.',
    contentHtml: `
      <p>Along the Elbe river corridor outside Dresden, steel framing for two new cleanroom bays rises above a cluster of mid-century research institutes. Inside the existing fabrication lines, engineers are not racing to shrink smartphone logic below two nanometers. Instead, they are calibrating wafer lines for silicon carbide power modules, integrated photonics, and radiation-hardened industrial controllers.</p>
      <h2>Why Legacy and Specialty Nodes Define Real Resilience</h2>
      <p>Public debates over semiconductor sovereignty frequently fixate on leading-edge consumer silicon. Yet factory shutdowns across European automotive and grid-equipment manufacturers over the past five years were overwhelmingly triggered by shortages of 28-nanometer to 130-nanometer microcontrollers and analog power regulators.</p>
      <blockquote>"Resilience in hardware is measured by the narrowest bottleneck in a bill of materials, not the smallest transistor gate on a flagship phone."</blockquote>
      <p>Procurement audits reviewed by Meridian Review show that industrial buyers are shifting from spot-market purchasing to ten-year capacity reservation agreements—an arrangement that aligns closely with our <a href="/articles/thermal-storage-nordic-grids">reporting on grid-scale capital cycles</a>.</p>
      <h3>Packaging and Metrology Bottlenecks</h3>
      <p>Even when wafer fabrication stays onshore, advanced testing and heterogeneous packaging frequently cross three continents before final assembly. New consortium grants now tie public co-investment directly to localizing wafer-level testing and optical metrology equipment inside the same regional cluster.</p>
      <ul>
        <li>Power-management ICs account for over 60% of industrial lead-time delays.</li>
        <li>Shared pilot lines reduce qualification costs for university photonics spinouts by 45%.</li>
        <li>Water-reclamation loops in Dresden fabs now recycle 78% of ultrapure rinse water.</li>
      </ul>
      <p>Whether those investments survive the next budget cycle depends on sustained demand from rail electrification, grid inverters, and industrial robotics rather than short-term subsidy headlines.</p>
    `,
    status: 'published',
    featured: true,
    categorySlug: 'technology',
    categoryName: 'Technology',
    tagSlugs: ['semiconductors', 'industrial-policy'],
    authorId: 'author-elena-rostova',
    authorName: 'Elena Rostova',
    authorSlug: 'elena-rostova',
    featuredImageUrl: '/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg',
    featuredImageAlt: 'Engineers inspecting silicon wafer lithography equipment inside a sunlit cleanroom',
    featuredImageCaption: 'Cleanroom metrology bay at a European specialty foundry pilot line.',
    seoTitle: 'Inside Europe’s Specialized Silicon Foundry Strategy',
    seoDescription: 'How European semiconductor fabs are prioritizing specialty power electronics, photonics, and industrial microcontrollers over consumer nodes.',
    noIndex: false,
    internalLinks: ['thermal-storage-nordic-grids', 'municipal-tram-procurement-reform'],
    readingTimeMinutes: 6,
    publishedAt: '2026-12-04T08:00:00.000Z',
    createdByUid: 'seed-system',
    createdAt: '2026-12-04T08:00:00.000Z',
    updatedAt: '2026-12-05T10:30:00.000Z',
  },
  {
    id: 'art-thermal-storage-nordic-grids',
    title: 'When Concrete and Sand Outperform Lithium on the Industrial Grid',
    slug: 'thermal-storage-nordic-grids',
    excerpt:
      'Long-duration thermal reservoirs are replacing peaker gas boilers in Nordic district heating networks—at a fraction of electrochemical battery costs.',
    contentHtml: `
      <p>At dusk along Norway’s western fjord coast, an unassuming corten-steel enclosure hums quietly beside a regional substation. Inside its insulated core, crushed volcanic stone heated to 650 degrees Celsius stores surplus wind generation for up to ninety hours without chemical degradation.</p>
      <h2>Matching Storage Physics to End-Use Demand</h2>
      <p>Lithium-iron-phosphate batteries excel at four-hour grid balancing and millisecond frequency response. However, nearly half of European industrial and municipal energy consumption arrives not as electricity, but as medium-grade process heat and district hot water.</p>
      <p>Converting cheap overnight wind power directly into stored thermal energy bypasses the expensive round-trip efficiency penalties of reconverting heat back into electricity—a distinction that grid planners discussed in our <a href="/articles/europe-sovereign-silicon-roadmap">power-electronics dispatch</a>.</p>
      <h3>Interconnection Queues and Tariff Design</h3>
      <p>The primary obstacle facing thermal storage developers is rarely thermodynamics; it is grid tariff structure. When industrial storage operators are billed identical peak-demand network charges as uninterruptible factories, absorbing curtailed wind power becomes uneconomic.</p>
      <ul>
        <li>Capital cost per thermal kilowatt-hour sits roughly 70% below utility lithium installations.</li>
        <li>Dynamic curtailment tariffs in three Nordic municipalities unlocked 420 MW of flexible load.</li>
      </ul>
    `,
    status: 'published',
    featured: true,
    categorySlug: 'climate',
    categoryName: 'Climate',
    tagSlugs: ['grid-storage', 'industrial-policy'],
    authorId: 'author-marcus-vance',
    authorName: 'Marcus Vance',
    authorSlug: 'marcus-vance',
    featuredImageUrl: '/src/assets/images/feature_grid_storage_1796664437063.jpg',
    featuredImageAlt: 'Corten steel and concrete thermal energy storage facility at dusk on a coastal headland',
    featuredImageCaption: 'Modular thermal storage plant adjacent to a coastal wind transmission corridor.',
    seoTitle: 'Thermal Energy Storage Outpaces Lithium for Industrial Heat',
    seoDescription: 'Long-duration thermal reservoirs cut district heating emissions and absorb curtailed wind power across Northern Europe.',
    noIndex: false,
    internalLinks: ['europe-sovereign-silicon-roadmap'],
    readingTimeMinutes: 5,
    publishedAt: '2026-12-02T07:30:00.000Z',
    createdByUid: 'seed-system',
    createdAt: '2026-12-02T07:30:00.000Z',
    updatedAt: '2026-12-03T11:15:00.000Z',
  },
  {
    id: 'art-municipal-tram-procurement',
    title: 'Why European Mid-Sized Cities Build Light Rail at One-Third the Cost',
    slug: 'municipal-tram-procurement-reform',
    excerpt:
      'Standardized rolling stock, in-house engineering teams, and utility-relocation compacts explain why tram extensions stay on budget across Central Europe.',
    contentHtml: `
      <p>In Prague’s Smichov district, a new 2.8-kilometer tram extension opened fourteen weeks ahead of schedule without a single bespoke station canopy or proprietary signaling vendor. Across Central Europe, mid-sized transit authorities are quietly proving that urban rail expansion does not require billion-euro megaproject budgets.</p>
      <h2>In-House Technical Capacity Versus Outsourcing</h2>
      <p>Comparative contract audits across twelve European transit agencies reveal a clear pattern: cities that retain permanent civil and electrical engineers inside municipal transport authorities pay 55% less per track-kilometer than municipalities that outsource specification writing to external consultancies.</p>
      <blockquote>"When a city loses the ability to evaluate a contractor’s rebar schedule internally, change orders become a permanent business model."</blockquote>
      <p>Standardized low-floor tram platforms, joint multi-city rolling-stock tenders, and dedicated traffic-signal priority loops deliver subway-grade reliability at surface-street capital costs.</p>
    `,
    status: 'published',
    featured: true,
    categorySlug: 'policy',
    categoryName: 'Policy',
    tagSlugs: ['urban-rail', 'civic-tech'],
    authorId: 'author-marcus-vance',
    authorName: 'Marcus Vance',
    authorSlug: 'marcus-vance',
    featuredImageUrl: '/src/assets/images/feature_urban_transit_1796664437668.jpg',
    featuredImageAlt: 'Sleek contemporary European tram gliding down a stone avenue in morning mist',
    featuredImageCaption: 'Dedicated surface right-of-way along a mixed-use European boulevard.',
    seoTitle: 'How Mid-Sized Cities Build Light Rail at Lower Cost',
    seoDescription: 'Contract audits reveal how standardized rolling stock and in-house municipal engineers keep European tramway expansions on budget.',
    noIndex: false,
    internalLinks: ['civic-archives-digital-permanence'],
    readingTimeMinutes: 5,
    publishedAt: '2026-11-28T09:00:00.000Z',
    createdByUid: 'seed-system',
    createdAt: '2026-11-28T09:00:00.000Z',
    updatedAt: '2026-11-29T14:20:00.000Z',
  },
  {
    id: 'art-civic-archives-digital-permanence',
    title: 'The Quiet Fragility of Born-Digital Public Records',
    slug: 'civic-archives-digital-permanence',
    excerpt:
      'Municipalities spent two decades moving zoning maps, council minutes, and environmental permits online. Now archivists face link rot and proprietary file decay.',
    contentHtml: `
      <p>Walk into the main reading room of a modern civic library and the physical collection remains legible after two hundred years. Ask the municipal clerk for a planning variance filed in 2009, however, and you are often handed a broken portal URL or an encrypted proprietary CAD attachment no current workstation can open.</p>
      <h2>Open Formats as Civic Memory</h2>
      <p>Digital preservationists warn that without statutory archival mandates requiring open, unencumbered file formats—such as PDF/A, GeoJSON, and plain-text XML manifests—an entire generation of local governance records risks vanishing silently during routine software migrations.</p>
      <p>Several regional archives have begun pairing automated checksum verification with public mirror repositories, mirroring the transparency principles outlined in our <a href="/editorial-policy">editorial verification standards</a>.</p>
    `,
    status: 'published',
    featured: false,
    categorySlug: 'culture',
    categoryName: 'Culture',
    tagSlugs: ['open-archives', 'civic-tech'],
    authorId: 'author-elena-rostova',
    authorName: 'Elena Rostova',
    authorSlug: 'elena-rostova',
    featuredImageUrl: '/src/assets/images/feature_civic_archives_1796664437178.jpg',
    featuredImageAlt: 'Sunlit concrete and oak reading room inside a contemporary public library and archive',
    featuredImageCaption: 'Public reading room housing both physical folios and regional digital archive terminals.',
    seoTitle: 'The Fragility of Born-Digital Civic Archives',
    seoDescription: 'Why municipalities are adopting open file formats and public mirror repositories to prevent digital record loss.',
    noIndex: false,
    internalLinks: ['municipal-tram-procurement-reform'],
    readingTimeMinutes: 4,
    publishedAt: '2026-11-24T10:00:00.000Z',
    createdByUid: 'seed-system',
    createdAt: '2026-11-24T10:00:00.000Z',
    updatedAt: '2026-11-25T09:10:00.000Z',
  },
  {
    id: 'art-public-procurement-software',
    title: 'Why Public-Sector Software Tenders Still Favor Incumbent Integrators',
    slug: 'public-procurement-software-tenders',
    excerpt:
      'Multi-year waterfall specifications lock out agile engineering teams before a single line of code is evaluated—and how modular tender pilots are breaking the cycle.',
    contentHtml: `
      <p>Every year, European ministries award billions of euros in digital service contracts structured around 400-page functional specifications written years before deployment. By the time a winning vendor delivers the first staging environment, both underlying policy rules and web standards have shifted.</p>
      <h2>Modular Lots and Open Source Reference Code</h2>
      <p>In cities piloting agile procurement frameworks, agencies split monolithic systems into small, independently tested API lots—requiring every deliverable to pass automated accessibility, latency, and security benchmarks before final invoicing.</p>
      <p>Early results show shorter delivery cycles and 40% higher participation from small domestic engineering studios.</p>
    `,
    status: 'published',
    featured: false,
    categorySlug: 'policy',
    categoryName: 'Policy',
    tagSlugs: ['civic-tech', 'industrial-policy'],
    authorId: 'author-elena-rostova',
    authorName: 'Elena Rostova',
    authorSlug: 'elena-rostova',
    featuredImageUrl: '/src/assets/images/feature_civic_archives_1796664437178.jpg',
    featuredImageAlt: 'Civic reading room representing public institutional reform',
    featuredImageCaption: 'Open procurement standards are reshaping municipal technology teams.',
    seoTitle: 'Reforming Public-Sector Software Procurement',
    seoDescription: 'How modular tenders and automated technical benchmarks help governments escape legacy IT vendor lock-in.',
    noIndex: false,
    internalLinks: ['civic-archives-digital-permanence'],
    readingTimeMinutes: 4,
    publishedAt: '2026-11-18T08:15:00.000Z',
    createdByUid: 'seed-system',
    createdAt: '2026-11-18T08:15:00.000Z',
    updatedAt: '2026-11-19T12:00:00.000Z',
  },
  {
    id: 'art-subsea-hvdc-interconnectors',
    title: 'Mapping the Subsea Cable Bottleneck Beneath the North Sea',
    slug: 'subsea-hvdc-interconnectors-north-sea',
    excerpt:
      'High-voltage direct-current cables are the circulatory system of offshore wind—yet only a handful of specialized laying vessels exist worldwide.',
    contentHtml: `
      <p>Generating gigawatts of offshore wind power in the North Sea solves only half the decarbonization equation. Moving that electricity across national borders requires extruded high-voltage direct-current (HVDC) subsea cables and converter stations whose order books now stretch past 2031.</p>
      <h2>Supply-Chain Discipline at Sea</h2>
      <p>Transmission operators have begun pooling multi-year cable orders across borders, trading bespoke voltage specifications for standardized 525-kilovolt designs that factories can run continuously without retooling.</p>
    `,
    status: 'published',
    featured: false,
    categorySlug: 'climate',
    categoryName: 'Climate',
    tagSlugs: ['grid-storage', 'semiconductors'],
    authorId: 'author-marcus-vance',
    authorName: 'Marcus Vance',
    authorSlug: 'marcus-vance',
    featuredImageUrl: '/src/assets/images/feature_grid_storage_1796664437063.jpg',
    featuredImageAlt: 'Coastal grid transmission and thermal energy facility at dusk',
    featuredImageCaption: 'Coastal substation tying offshore generation into regional storage hubs.',
    seoTitle: 'The Subsea HVDC Cable Bottleneck in Europe',
    seoDescription: 'Standardized 525kV designs and pooled orders aim to clear multi-year backlogs for offshore wind transmission cables.',
    noIndex: false,
    internalLinks: ['thermal-storage-nordic-grids'],
    readingTimeMinutes: 4,
    publishedAt: '2026-11-12T07:00:00.000Z',
    createdByUid: 'seed-system',
    createdAt: '2026-11-12T07:00:00.000Z',
    updatedAt: '2026-11-13T16:40:00.000Z',
  },
];

export const SEED_REDIRECTS: RedirectRule[] = [
  {
    id: 'red-tech-legacy',
    sourcePath: '/tech',
    targetPath: '/category/technology',
    statusCode: 301,
    active: true,
    notes: 'Legacy section URL redirect to /category/technology',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
  {
    id: 'red-old-silicon-slug',
    sourcePath: '/articles/europe-chip-act-2026',
    targetPath: '/articles/europe-sovereign-silicon-roadmap',
    statusCode: 301,
    active: true,
    notes: 'Updated slug redirect preserving inbound backlinks',
    createdAt: SEED_NOW,
    updatedAt: SEED_NOW,
  },
];

export const SEED_SITE_SETTINGS: SiteSettings = {
  id: 'default',
  siteName: 'Meridian Review',
  tagline: 'Independent Journalism on Technology, Policy & Civic Systems',
  publisherUrl: 'https://meridianreview.org',
  logoUrl: '/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg',
  defaultAuthorId: 'author-elena-rostova',
  postsPerPage: 9,
  ga4MeasurementId: '',
  gtmContainerId: '',
  gscVerificationToken: '',
  consentRequired: true,
  consentBannerText:
    'Meridian Review uses privacy-respecting analytics only when enabled to measure readership and improve journalism performance.',
  updatedAt: SEED_NOW,
};

export const SEED_SEO_CONFIG: SeoConfig = {
  id: 'default',
  titleTemplate: '%s – Meridian Review',
  defaultTitle: 'Meridian Review – Independent Journalism on Technology, Policy & Civic Systems',
  defaultDescription:
    'Reporting and structural analysis on semiconductors, clean energy grids, urban transit, and digital civic infrastructure.',
  defaultOgImage: '/src/assets/images/hero_semiconductor_cleanroom_1796664437994.jpg',
  defaultRobots: 'index, follow, max-image-preview:large',
  twitterHandle: '@meridianreview',
  enableOrganizationSchema: true,
  enableWebsiteSchema: true,
  sitemapChangeFreq: 'weekly',
  updatedAt: SEED_NOW,
};

export const SEED_CATALOG: PublishingCatalog = {
  articles: SEED_ARTICLES,
  categories: SEED_CATEGORIES,
  tags: SEED_TAGS,
  authors: SEED_AUTHORS,
  redirects: SEED_REDIRECTS,
  siteSettings: SEED_SITE_SETTINGS,
  seoConfig: SEED_SEO_CONFIG,
};
