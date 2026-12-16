// Changing a quadrant's groups takes several async calls: finding the window's
// group, then joining or creating it. The popup, the dashboard and the
// background each make such changes on their own, so they share one Web Lock
// (held across every page of the extension and its service worker) and run
// them one at a time; otherwise two at once can both create the same group.
export function withGroupLock(work) {
  return navigator.locks.request("eisenhower-tab-matrix-groups", work);
}
