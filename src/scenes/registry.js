/** Story order and lazy loaders. Each chapter is its own bundle, fetched when it is about to be played. */
export const ORDER = ['intro', '1', '2', '3', '4', '5', '6', '7', '8'];
export const LOADERS = {
  1: () => import('./chapters/Ch1Settlement.js'), 2: () => import('./chapters/Ch2Hospital.js'), 3: () => import('./chapters/Ch3Pull.js'), 4: () => import('./chapters/Ch4Signal.js'),
  5: () => import('./chapters/Ch5Double.js'), 6: () => import('./chapters/Ch6Observers.js'), 7: () => import('./chapters/Ch7Giants.js'), 8: () => import('./chapters/Ch8Hungry.js'),
};
export const nextOf = (id) => ORDER[ORDER.indexOf(id) + 1] || null;
