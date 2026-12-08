import type { AssetGraphData } from "../api/types";

export type NetworkContext = { address: AssetGraphData["nodes"][number]; connections: AssetGraphData["edges"] };

/** Routing observations are host context, never an intermediate host or a new connectivity edge. */
export function separateNetworkContext(graph: AssetGraphData): AssetGraphData {
  const infrastructure = graph.nodes.filter((node) => node.kind === "INFRASTRUCTURE_ADDRESS");
  const ids = new Set(infrastructure.map((node) => node.id));
  const remainingNodes = graph.nodes.filter((node) => !ids.has(node.id));
  const network_context = infrastructure.map((address) => ({ address,
    connections: graph.edges.filter((edge) => edge.source === address.id || edge.target === address.id) }));
  return { ...graph, network_context,
    default_root_id: graph.default_root_id != null && ids.has(graph.default_root_id) ? null : graph.default_root_id,
    entry_node_ids: graph.entry_node_ids?.filter((id) => !ids.has(id)),
    nodes: remainingNodes,
    edges: graph.edges.filter((edge) => !ids.has(edge.source) && !ids.has(edge.target)),
    tunnels: graph.tunnels?.map((tunnel) => ({ ...tunnel,
      target_node_ids: tunnel.target_node_ids?.filter((id) => !ids.has(id)) })),
    summary: graph.summary ? { ...graph.summary,
      verified_hosts: remainingNodes.filter((node) => node.kind === "HOST").length,
      unconfirmed_addresses: remainingNodes.filter((node) => node.kind !== "HOST").length } : undefined };
}
