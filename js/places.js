// Starting places. "fans" (1 to 3) and "town" (how busy it is without students) are first guesses from the call;
// the outing log corrects them. Colleges are listed by which crowd passes there.
export const SPOTS = [
  { id: 'emerson', name: 'Boylston stop', place: 'Boylston St at Tremont St, by Emerson', fans: 3, colleges: [{ id: 'emerson', weight: 1 }, { id: 'suffolk', weight: .5 }], words: ['emerson', 'boylston', 'boylston street'] },
  { id: 'bu', name: 'Marsh Plaza', place: '735 Commonwealth Ave, Boston University', fans: 3, colleges: [{ id: 'bu', weight: 1 }], words: ['bu', 'boston university', 'marsh', 'comm ave', 'commonwealth ave'] },
  { id: 'berklee', name: 'Mass Ave by Berklee', place: 'Massachusetts Ave at Boylston St', fans: 3, colleges: [{ id: 'berklee', weight: 1 }, { id: 'northeastern', weight: .4 }], words: ['berklee', 'berkeley', 'berkley', 'mass ave', 'hynes'] },
  { id: 'suffolk', name: 'Park Street', place: 'Tremont St at Park St, by Suffolk', fans: 3, town: .7, colleges: [{ id: 'suffolk', weight: 1 }, { id: 'emerson', weight: .5 }], words: ['suffolk', 'park st', 'park street', 'boston common', 'the common'] },
  { id: 'northeastern', name: 'Huntington Ave by Northeastern', place: '360 Huntington Ave', fans: 2, colleges: [{ id: 'northeastern', weight: 1 }], words: ['northeastern', 'huntington', 'ruggles'] },
  { id: 'davis', name: 'Davis Square', place: 'Davis Square, Somerville, near Tufts', fans: 2, town: .75, colleges: [{ id: 'tufts', weight: .9 }], words: ['davis', 'tufts', 'somerville'] },
  { id: 'mit', name: 'Mass Ave by MIT', place: '77 Massachusetts Ave, Cambridge', fans: 1, colleges: [{ id: 'mit', weight: 1 }], words: ['mit', 'kendall'] },
  { id: 'central', name: 'Central Square', place: 'Mass Ave at Prospect St, Cambridge', fans: 2, town: .85, words: ['central', 'central sq'] },
  { id: 'newbury', name: 'Newbury Street', place: 'Newbury St, Back Bay', fans: 2, town: .95, words: ['newbury', 'back bay', 'copley'] },
  { id: 'faneuil', name: 'Faneuil Hall', place: 'Quincy Market', fans: 1, town: 1.05, words: ['faneuil', 'quincy market'] },
];
export const JOBS = [
  { id: 'edit', title: 'Edit videos', hours: 4, block: 2, from: 600, to: 1140 },
  { id: 'film', title: 'Film', hours: 2, block: 2, from: 660, to: 1200, outside: true },
  { id: 'reply', title: 'Answer messages', hours: 1.5, block: .5, from: 600, to: 840 },
];
export const PREFS = { hours: 6, outing: 2, perDay: 1, restDay: true, goal: .5, earliest: 600, latest: 1470, waitDays: 2, myDays: 1, jobs: JOBS };
