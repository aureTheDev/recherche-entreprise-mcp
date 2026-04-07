# recherche-entreprise-mcp

MCP server for the French [Recherche d'Entreprises API](https://recherche-entreprises.api.gouv.fr). No authentication required. Rate limit: 7 req/s.

## Tools

### `search_entreprises`
Search companies by free text, SIREN, address, manager name, and many filters (activity code, location, legal status, certifications, financials…).

### `search_entreprises_near_point`
Search companies near a geographic point (lat/long) within a configurable radius (up to 50 km).

## Build & Run

```bash
docker build -t recherche-entreprise-mcp .
docker run --rm -i recherche-entreprise-mcp
```

## Claude Desktop configuration

```json
{
  "mcpServers": {
    "recherche-entreprise": {
      "command": "docker",
      "args": ["run", "--rm", "-i", "recherche-entreprise-mcp"]
    }
  }
}
```
