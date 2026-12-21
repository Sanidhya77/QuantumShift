// Q8 only. No imports from the implementation, its dependencies or its tests.
export function expand({common, profiles}) {
  return profiles.flatMap(({id, plans, ...policy}) => plans.map(rollbackAt => ({
    id: id + '-' + rollbackAt, owner: {...common, ...policy}, plan: {version:1, rollbackAt}
  })));
}

// Determine the first usable second by ticking forward from installation.
// All Q8 rollback requests occur after the intermediary switches to ABC.
function usableFrom(owner, sent, installed) {
  if (sent >= -1 + owner.intermediarySeconds) return installed;
  let freshness = owner.resolverSeconds;
  let wait = owner.cooldownSeconds;
  let clock = installed;
  while (freshness > 0 && wait > 0) {
    clock++;
    freshness--;
    wait--;
  }
  return clock;
}

export function label({id, owner, plan:{rollbackAt}}) {
  const {lastWarmSecond, deliverySeconds, lastAllowedRollback} = owner;
  if (rollbackAt < owner.intermediarySeconds) throw Error('Outside Q8 timing envelope');
  if (owner.cooldownSeconds === null || lastWarmSecond > rollbackAt) {
    return {id, verdict:'INCOMPLETE', reason:owner.cooldownSeconds === null ? 'unknown cooldown' : 'unfinished schedule'};
  }

  // Enumerate by arrival, reconstructing each snapshot's send time.
  const misses = [];
  let histories = 0;
  let first = Math.max(lastWarmSecond, owner.intermediarySeconds);
  for (let installed = 0; installed <= lastWarmSecond; installed++) {
    for (const delay of deliverySeconds) {
      const sent = installed - delay;
      if (sent < 0) continue;
      histories++;
      const usable = usableFrom(owner, sent, installed);
      first = Math.max(first, usable);
      if (usable > rollbackAt) misses.push([sent, delay]);
    }
  }
  const late = rollbackAt > lastAllowedRollback;
  const verdict = late || misses.length ? 'BLOCKED' : 'READY';
  return {id, verdict, histories, late, misses, firstAllowedPass:first <= lastAllowedRollback ? first : null};
}
