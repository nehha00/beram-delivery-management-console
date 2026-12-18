const ACTIVE_STATUSES = ["rider_assigned", "picked_up"];

const NEXT_STATUS = {
  placed: ["accepted", "cancelled"],
  accepted: ["rider_assigned", "cancelled"],
  rider_assigned: ["picked_up", "cancelled"],
  picked_up: ["delivered"],
  delivered: [],
  cancelled: [],
};

function canTransition(from, to) {
  return (NEXT_STATUS[from] || []).includes(to);
}

function historyEntry({ from, to, actor, actorName, source, at }) {
  return {
    from: from || null,
    to,
    at: at || new Date(),
    actor: actor || null,
    actorName: actorName || "System",
    source: source || "system",
  };
}

module.exports = { ACTIVE_STATUSES, NEXT_STATUS, canTransition, historyEntry };
