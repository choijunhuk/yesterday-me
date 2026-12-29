// people: 어제들까지 합친 사람 수, len: 하루에 걸을 수 있는 걸음, answer: 가장 짧은 풀이(첫날부터 오늘까지)
export const LEVELS = [
  { people: 2, len: 8, rows: ["#######", "a.S.A.G", "#######"], answer: ["LL", "RWRRR"] },
  { people: 2, len: 17, rows: [".....", "..#..", "..#aS", "A####", "....G", "..#.."], answer: ["L", "LUULLLDDDDRRRR"] },
  { people: 2, len: 14, rows: [".G#...", "..#S..", "..###o", "#.A..a", "..#...", "..#..."], answer: ["RRDD", "RRDDLLLLUUU"] },
  { people: 2, len: 13, rows: [".G.#..", "...X..", "...#..", "#####A", "#.##ax", "....S.", "..#..."], answer: ["U", "RUUULULLLU"] },
  { people: 2, len: 14, rows: ["S.#..", "a.#..", "b.#G.", "A###B", "..A.."], answer: ["WDWWWD", "DDDDRRRRUUL"] },
  { people: 2, len: 19, rows: [".Ab..", ".#aS.", ".####", "...#G", "A###.", "...#B", "....."], answer: ["LWWWWWWU", "LULLDDDDDRRDRRUUU"] },
  { people: 2, len: 16, rows: ["....a", "#X#..", "..#B#", "Sx#.G", "A####", "..b.."], answer: ["WWWWWWWDDRR", "RUUURRRWWLDDDR"] },
  { people: 2, len: 13, rows: [".#....", "G#..#.", ".#.###", "B#.#.S", ".A.#b.", ".#.oa."], answer: ["WWWLDDU", "LDDLLULLUUU"] },
  { people: 2, len: 23, rows: ["...A.", "b..#.", ".###B", "...#.", "...#G", "##a##", "..o.S"], answer: ["WLLWWWWWWWWUULLUUU", "LLUULLUUURRURRWWWDDDD"] },
  { people: 3, len: 15, rows: ["###Sa.", ".#..#.", ".####A", "G#.#.b", ".A.B.."], answer: ["RRWWLRL", "RRLRDDD", "RRDDDLDLLLLU"] },
  { people: 3, len: 15, rows: ["...##", "...AG", "a..#.", "B####", "...#.", ".b.oS"], answer: ["LLL", "LLLLUUU", "LLLLUUURRURR"] },
  { people: 3, len: 14, rows: ["..Xb.", "..#Sx", "..#..", "#B###", "a..A.", "...#G"], answer: ["U", "ULLDDDDL", "ULLDDDDRRRD"] },
  { people: 3, len: 13, rows: ["baS#.", "...C.", "...#A", "B###G", ".c.#."], answer: ["L", "LLDDDDR", "WWLLRRDRRDD"] },
  { people: 3, len: 16, rows: ["G.#.b.", "#C#...", "..#.S.", "c.##a#", "A##...", "..B.#."], answer: ["RLUUDDD", "DDLDLLLUU", "DDLDLLLUURUUUL"] },
  { people: 3, len: 17, rows: ["...C.b", ".a.#x.", "##B#..", "...##X", "A###.S", "G..#c."], answer: ["DL", "WWWUWUUULLLLD", "UULUULLDDWDLLDD"] },
];
