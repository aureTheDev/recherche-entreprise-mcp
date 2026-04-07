import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BASE_URL = "https://recherche-entreprises.api.gouv.fr";

// --- Helpers ---

async function fetchApi(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): Promise<unknown> {
  const url = new URL(`${BASE_URL}${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  }
  const response = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`API error ${response.status}: ${text}`);
  }
  return response.json();
}

// --- Shared schema fragments ---

const pagination = {
  page: z.number().int().min(1).optional().describe("Page number (default 1)"),
  per_page: z
    .number()
    .int()
    .min(1)
    .max(25)
    .optional()
    .describe("Results per page, max 25 (default 10)"),
};

const establishmentOptions = {
  limite_matching_etablissements: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Max related establishments to return (1–100, default 10)"),
  page_etablissements: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("Page for related establishments (default 1)"),
  sort_by_size: z
    .boolean()
    .optional()
    .describe("Sort results by number of establishments"),
};

const responseOptions = {
  minimal: z
    .boolean()
    .optional()
    .describe("Return minimal response to reduce payload size"),
  include: z
    .string()
    .optional()
    .describe("Comma-separated fields to include when minimal=true"),
};

const statusFilters = {
  etat_administratif: z
    .enum(["A", "C"])
    .optional()
    .describe("Administrative status: A = Active, C = Ceased"),
  categorie_entreprise: z
    .string()
    .optional()
    .describe("Enterprise size category: PME, ETI or GE"),
  nature_juridique: z
    .string()
    .optional()
    .describe("Legal category code(s), comma-separated"),
  tranche_effectif_salarie: z
    .string()
    .optional()
    .describe(
      "Employee count bracket code(s), comma-separated (00=0, 01=1-2, 02=3-5, 03=6-9, 11=10-19, 12=20-49, 21=50-99, 22=100-199, 31=200-249, 32=250-499, 41=500-999, 42=1000-1999, 51=2000-4999, 52=5000-9999, 53=10000+)"
    ),
};

const locationFilters = {
  code_postal: z
    .string()
    .optional()
    .describe("Postal code(s), comma-separated (e.g. '75008,75009')"),
  code_commune: z
    .string()
    .optional()
    .describe("INSEE commune code(s), comma-separated"),
  departement: z
    .string()
    .optional()
    .describe("Department code(s), comma-separated (e.g. '75,69')"),
  region: z.string().optional().describe("Region code(s), comma-separated"),
  epci: z.string().optional().describe("EPCI SIREN number(s), comma-separated"),
  code_collectivite_territoriale: z
    .string()
    .optional()
    .describe("Territorial collectivity code"),
};

const certificationFilters = {
  est_bio: z.boolean().optional().describe("Organic certified (Agriculture Biologique)"),
  est_rge: z
    .boolean()
    .optional()
    .describe("RGE label (environmental guarantee for energy renovation)"),
  est_qualiopi: z.boolean().optional().describe("Qualiopi certified training quality"),
  est_organisme_formation: z.boolean().optional().describe("Registered training organisation"),
  est_finess: z.boolean().optional().describe("Healthcare/social sector (FINESS registry)"),
  est_uai: z.boolean().optional().describe("UAI registered educational establishment"),
  est_ess: z.boolean().optional().describe("Social and solidarity economy (ESS) member"),
  est_siae: z
    .boolean()
    .optional()
    .describe("Economic insertion structure (SIAE)"),
  est_association: z.boolean().optional().describe("Has an association identifier (RNA)"),
  est_entrepreneur_individuel: z
    .boolean()
    .optional()
    .describe("Individual entrepreneur (EI/EIRL/micro-entrepreneur)"),
  est_service_public: z.boolean().optional().describe("Public administration or service"),
  est_collectivite_territoriale: z
    .boolean()
    .optional()
    .describe("Territorial collectivity (commune, département, région…)"),
  est_societe_mission: z.boolean().optional().describe("Mission-driven company (société à mission)"),
  est_entrepreneur_spectacle: z
    .boolean()
    .optional()
    .describe("Entertainment sector licence holder"),
  est_alim_confiance: z
    .boolean()
    .optional()
    .describe("Has a health inspection result (Alim'confiance)"),
  est_patrimoine_vivant: z
    .boolean()
    .optional()
    .describe("Living Heritage Enterprise (EPV label)"),
  est_achats_responsables: z
    .boolean()
    .optional()
    .describe("RFAR responsible purchasing label holder"),
  convention_collective_renseignee: z
    .boolean()
    .optional()
    .describe("Has a collective agreement (convention collective) on record"),
  egapro_renseignee: z
    .boolean()
    .optional()
    .describe("Has gender equality index (EgaPro) on record"),
};

const financialFilters = {
  ca_min: z.number().int().optional().describe("Minimum annual revenue (€)"),
  ca_max: z.number().int().optional().describe("Maximum annual revenue (€)"),
  resultat_net_min: z.number().int().optional().describe("Minimum net profit (€)"),
  resultat_net_max: z.number().int().optional().describe("Maximum net profit (€)"),
};

const activityFilters = {
  activite_principale: z
    .string()
    .optional()
    .describe("NAF/APE activity code(s), comma-separated (e.g. '62.01Z,62.02A')"),
  section_activite_principale: z
    .string()
    .optional()
    .describe(
      "Activity section letter(s) A–U, comma-separated (A=Agriculture, C=Manufacturing, F=Construction, G=Trade, I=Hospitality, J=IT/Media, K=Finance, M=Professional services, N=Admin, Q=Health…)"
    ),
};

const idFilters = {
  id_convention_collective: z
    .string()
    .optional()
    .describe("Collective agreement identifier (IDCC code)"),
  id_finess: z.string().optional().describe("Geographic FINESS identifier"),
  id_rge: z.string().optional().describe("RGE identifier"),
  id_uai: z.string().optional().describe("UAI identifier"),
};

// --- MCP Server ---

const server = new McpServer({
  name: "recherche-entreprise",
  version: "1.0.0",
});

// Tool 1: lookup by SIREN
server.tool(
  "get_entreprise_by_siren",
  "Look up a French company directly by its SIREN number (9-digit unique company identifier) or SIRET number (14-digit establishment identifier). Returns full company details including establishments, directors, financials, and certifications.",
  {
    siren_or_siret: z
      .string()
      .describe("SIREN (9 digits) or SIRET (14 digits) of the company to look up"),
    ...responseOptions,
    ...establishmentOptions,
  },
  async ({ siren_or_siret, ...rest }: { siren_or_siret: string; [key: string]: string | number | boolean | undefined }) => {
    const data = await fetchApi("/search", {
      q: siren_or_siret,
      per_page: 1,
      ...rest,
    } as Record<string, string | number | boolean | undefined>);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
);

// Tool 2: full-text search
server.tool(
  "search_entreprises",
  "Search French companies by name, address, or any keyword. Supports rich filtering by location, activity, legal status, size, certifications, and financial data. Returns paginated results with company details and establishments.",
  {
    q: z
      .string()
      .optional()
      .describe(
        "Free-text query: company name, brand, address, manager name, elected official, keywords"
      ),
    ...locationFilters,
    ...activityFilters,
    ...statusFilters,
    ...certificationFilters,
    ...financialFilters,
    ...idFilters,
    ...establishmentOptions,
    ...responseOptions,
    ...pagination,
  },
  async (params: Record<string, string | number | boolean | undefined>) => {
    const data = await fetchApi("/search", params as Record<string, string | number | boolean | undefined>);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
);

// Tool 3: geographic search
server.tool(
  "search_entreprises_near_point",
  "Find French companies near a geographic location (latitude/longitude). Useful for finding businesses in a neighborhood, around a landmark, or within a delivery area. Returns results sorted by proximity.",
  {
    lat: z
      .number()
      .describe(
        "Latitude of the center point in decimal degrees (e.g. 48.8566 for Paris, 45.7640 for Lyon)"
      ),
    long: z
      .number()
      .describe(
        "Longitude of the center point in decimal degrees (e.g. 2.3522 for Paris, 4.8357 for Lyon)"
      ),
    radius: z
      .number()
      .optional()
      .describe("Search radius in kilometres, max 50 (default 5)"),
    ...activityFilters,
    ...establishmentOptions,
    ...responseOptions,
    ...pagination,
  },
  async (params: Record<string, string | number | boolean | undefined>) => {
    const data = await fetchApi("/near_point", params as Record<string, string | number | boolean | undefined>);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
);

// Tool 4: search by dirigeant / elected official
server.tool(
  "search_by_dirigeant",
  "Find French companies by the name of a manager (dirigeant) or elected official (élu). Useful for due diligence, identifying all companies managed by a person, or finding public officials' mandates.",
  {
    nom_personne: z.string().describe("Last name of the manager or elected official"),
    prenoms_personne: z.string().optional().describe("First name(s)"),
    type_personne: z
      .enum(["dirigeant", "elu"])
      .optional()
      .describe(
        "Person type: 'dirigeant' (company manager/director) or 'elu' (elected public official)"
      ),
    date_naissance_personne_min: z
      .string()
      .optional()
      .describe("Minimum birth date to disambiguate (YYYY-MM-DD)"),
    date_naissance_personne_max: z
      .string()
      .optional()
      .describe("Maximum birth date to disambiguate (YYYY-MM-DD)"),
    ...locationFilters,
    ...activityFilters,
    ...statusFilters,
    ...establishmentOptions,
    ...responseOptions,
    ...pagination,
  },
  async (params: Record<string, string | number | boolean | undefined>) => {
    const data = await fetchApi("/search", params as Record<string, string | number | boolean | undefined>);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
);

// Tool 5: search by activity / sector
server.tool(
  "search_by_activite",
  "Find French companies by business activity (NAF/APE code or activity section). Useful for sector analysis, finding competitors, supplier discovery, or market research. Can be combined with location and size filters.",
  {
    activite_principale: z
      .string()
      .optional()
      .describe(
        "NAF/APE code(s), comma-separated (e.g. '62.01Z' for software development, '41.20A' for building construction, '47.11F' for supermarkets)"
      ),
    section_activite_principale: z
      .string()
      .optional()
      .describe(
        "Activity section(s) A–U, comma-separated (A=Agriculture, B=Mining, C=Manufacturing, D=Energy, E=Water/Waste, F=Construction, G=Trade, H=Transport, I=Hospitality, J=IT/Media/Telecom, K=Finance/Insurance, L=Real estate, M=Professional/Scientific, N=Admin/Support, O=Public admin, P=Education, Q=Health/Social, R=Arts, S=Other services, T=Households, U=Extraterritorial)"
      ),
    q: z.string().optional().describe("Additional keyword to refine results"),
    ...locationFilters,
    ...statusFilters,
    ...certificationFilters,
    ...financialFilters,
    ...establishmentOptions,
    ...responseOptions,
    ...pagination,
  },
  async (params: Record<string, string | number | boolean | undefined>) => {
    const data = await fetchApi("/search", params as Record<string, string | number | boolean | undefined>);
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
);

// --- Start ---

const transport = new StdioServerTransport();
await server.connect(transport);
