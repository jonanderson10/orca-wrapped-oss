// Stop names as keys, so "Pine St & 3rd Ave" finds "3rd Ave & Pine St - Bay 2".
const SHORT = { avenue: 'ave', street: 'st', boulevard: 'blvd', road: 'rd', drive: 'dr', place: 'pl', highway: 'hwy', parkway: 'pkwy', lane: 'ln', international: "int'l", intl: "int'l", university: 'univ', north: 'n', south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw', center: 'ctr', centre: 'ctr', 'tc': 'transit ctr' }
export const tidy = s => s.replace(/\s*\[[^\]]*\]\s*$/, '').replace(/[\s,-]+(bay|zone|platform|stop)\s+\w{1,3}$/i, '').replace(/\s+/g, ' ').trim()
export const keyOf = s => tidy(s).toLowerCase().replace(/[.’]/g, m => (m === '.' ? '' : "'")).replace(/[a-z']+/g, w => SHORT[w] || w)
  .split(/\s*(?:&|\/|@|\bat\b|\band\b)\s*/).filter(Boolean).sort().join('&')
