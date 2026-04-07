import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BASE_URL = "https://recherche-entreprises.api.gouv.fr";

// --- Shared filter schemas ---

const commonFilters = {
  activite_principale: z
    .string()
    .optional()
    .describe("NAF/APE activity code(s), comma-separated (e.g. '62.01Z,62.02A')"),
  section_activite_principale: z
    .string()
    .optional()
    .describe("Activity section letter(s) A–U, comma-separated"),
  etat_administratif: z
    .enum(["A", "C"])
    .optional()
    .describe("Administrative status: A = Active, C = Ceased"),
  nature_juridique: z
    .string()
    .optional()
    .describe("Legal category code(s), comma-separated"),
  categorie_entreprise: z
    .string()
    .optional()
    .describe("Enterprise category: PME, ETI or GE"),
  tranche_effectif_salarie: z
    .string()
    .optional()
    .describe("Employee count bracket code(s), comma-separated"),
  est_association: z.boolean().optional().describe("Filter to associations only"),
  est_entrepreneur_individuel: z
    .boolean()
    .optional()
    .describe("Filter to individual entrepreneurs only"),
  est_service_public: z.boolean().optional().describe("Filter to public services only"),
  est_ess: z
    .boolean()
    .optional()
    .describe("Filter to social/solidarity economy (ESS) members"),
  est_bio: z.boolean().optional().describe("Filter to organic-certified establishments"),
  est_rge: z
    .boolean()
    .optional()
    .describe("Filter to RGE (environmental guarantee) holders"),
  est_qualiopi: z.boolean().optional().describe("Filter to Qualiopi certified entities"),
  est_organisme_formation: z
    .boolean()
    .optional()
    .describe("Filter to training organisations"),
  est_finess: z
    .boolean()
    .optional()
    .describe("Filter to healthcare/social sector (FINESS)"),
  est_uai: z.boolean().optional().describe("Filter to UAI registered establishments"),
  est_societe_mission: z
    .boolean()
    .optional()
    .describe("Filter to mission-driven companies"),
  est_collectivite_territoriale: z
    .boolean()
    .optional()
    .describe("Filter to territorial collectivities"),
  limite_matching_etablissements: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Max number of related establishments to return (1–100, default 10)"),
  minimal: z
    .boolean()
    .optional()
    .describe("Return minimal response to reduce payload size"),
  include: z
    .string()
    .optional()
    .describe("Comma-separated fields to include when minimal=true"),
  page: z.number().int().min(1).optional().describe("Page number (default 1)"),
  per_page: z
    .number()
    .int()
    .min(1)
    .max(25)
    .optional()
    .describe("Results per page, max 25 (default 10)"),
  sort_by_size: z
    .boolean()
    .optional()
    .describe("Sort results by number of establishments"),
};

// --- Helper ---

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

// --- MCP Server ---

const server = new McpServer({
  name: "recherche-entreprise",
  version: "1.0.0",
});

// Tool 1: search
server.tool(
  "search_entreprises",
  "Search French companies (entreprises) by name, SIREN, address, managers, or elected officials. Supports rich filtering by activity, location, legal status, certifications, and financial data.",
  {
    q: z
      .string()
      .optional()
      .describe(
        "Free-text search: company name, SIREN, address, manager name, elected official name"
      ),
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
    nom_personne: z
      .string()
      .optional()
      .describe("Last name of a manager or elected official"),
    prenoms_personne: z
      .string()
      .optional()
      .describe("First name(s) of a manager or elected official"),
    date_naissance_personne_min: z
      .string()
      .optional()
      .describe("Minimum birth date of person (YYYY-MM-DD)"),
    date_naissance_personne_max: z
      .string()
      .optional()
      .describe("Maximum birth date of person (YYYY-MM-DD)"),
    type_personne: z
      .enum(["dirigeant", "elu"])
      .optional()
      .describe("Person type: dirigeant (manager) or elu (elected official)"),
    ca_min: z.number().int().optional().describe("Minimum annual revenue (€)"),
    ca_max: z.number().int().optional().describe("Maximum annual revenue (€)"),
    resultat_net_min: z.number().int().optional().describe("Minimum net profit (€)"),
    resultat_net_max: z.number().int().optional().describe("Maximum net profit (€)"),
    id_convention_collective: z
      .string()
      .optional()
      .describe("Collective agreement (IDCC) identifier"),
    id_finess: z.string().optional().describe("Geographic FINESS identifier"),
    id_rge: z.string().optional().describe("RGE identifier"),
    id_uai: z.string().optional().describe("UAI identifier"),
    convention_collective_renseignee: z
      .boolean()
      .optional()
      .describe("Has a collective agreement recorded"),
    egapro_renseignee: z
      .boolean()
      .optional()
      .describe("Has gender equality index (EgaPro) recorded"),
    est_entrepreneur_spectacle: z
      .boolean()
      .optional()
      .describe("Filter to entertainment licence holders"),
    est_alim_confiance: z
      .boolean()
      .optional()
      .describe("Filter to entities with a health control result (Alim'confiance)"),
    est_patrimoine_vivant: z
      .boolean()
      .optional()
      .describe("Filter to Living Heritage Enterprise (EPV) label holders"),
    est_achats_responsables: z
      .boolean()
      .optional()
      .describe("Filter to RFAR (responsible purchasing) label holders"),
    est_siae: z
      .boolean()
      .optional()
      .describe("Filter to economic insertion structures (SIAE)"),
    code_collectivite_territoriale: z
      .string()
      .optional()
      .describe("Territorial collectivity code"),
    page_etablissements: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Page number for related establishments (default 1)"),
    ...commonFilters,
  },
  async (params) => {
    const data = await fetchApi("/search", params as Record<string, string | number | boolean | undefined>);
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    };
  }
);

// Tool 2: near_point
server.tool(
  "search_entreprises_near_point",
  "Search French companies (entreprises) near a geographic point (latitude/longitude). Returns companies within a given radius sorted by proximity.",
  {
    lat: z
      .number()
      .describe("Latitude of the search center point (e.g. 48.8566 for Paris)"),
    long: z
      .number()
      .describe("Longitude of the search center point (e.g. 2.3522 for Paris)"),
    radius: z
      .number()
      .optional()
      .describe("Search radius in kilometres, max 50 (default 5)"),
    page_etablissements: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Page number for related establishments (default 1)"),
    ...commonFilters,
  },
  async (params) => {
    const data = await fetchApi("/near_point", params as Record<string, string | number | boolean | undefined>);
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    };
  }
);

// --- Start ---

const transport = new StdioServerTransport();
await server.connect(transport);
