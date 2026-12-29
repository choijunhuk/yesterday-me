// people: 어제들까지 합친 사람 수, len: 하루에 걸을 수 있는 걸음, answer: 가장 짧은 풀이(첫날부터 오늘까지)
// id는 저장한 진행을 알아보는 이름이라 순서를 바꿔도 그대로 둔다
export const CHAPTERS = [
  { name: "발판", levels: [
    { id: "one", people: 2, len: 12, rows: ["#######", "Sa..A.G", "#######"], answer: ["R", "RRRRRR"] },
    { id: "a", people: 2, len: 10, rows: ["#######", "a.S.A.G", "#######"], answer: ["LL", "RWRRR"] },
    { id: "three", people: 2, len: 14, rows: ["S.A.b", "#.###", "a.B.G"], answer: ["RRRRRRR", "RDDLRRRRRR"] },
    { id: "b", people: 2, len: 17, rows: [".....", "..#..", "..#aS", "A####", "....G", "..#.."], answer: ["L", "LUULLLDDDDRRRR"] },
    { id: "c", people: 2, len: 14, rows: [".G#...", "..#S..", "..###o", "#.A..a", "..#...", "..#..."], answer: ["RRDD", "RRDDLLLLUUU"] },
    { id: "d", people: 2, len: 13, rows: [".G.#..", "...X..", "...#..", "#####A", "#.##ax", "....S.", "..#..."], answer: ["U", "RUUULULLLU"] },
    { id: "e", people: 2, len: 14, rows: ["S.#..", "a.#..", "b.#G.", "A###B", "..A.."], answer: ["WDWWWD", "DDDDRRRRUUL"] },
    { id: "f", people: 2, len: 19, rows: [".Ab..", ".#aS.", ".####", "...#G", "A###.", "...#B", "....."], answer: ["LWWWWWWU", "LULLDDDDDRRDRRUUU"] },
    { id: "h", people: 2, len: 13, rows: [".#....", "G#..#.", ".#.###", "B#.#.S", ".A.#b.", ".#.oa."], answer: ["WWWLDDU", "LDDLLULLUUU"] },
  ] },
  { name: "스위치", levels: [
    { id: "s1", people: 2, len: 6, rows: ["#######", "t.S.T.G", "#######"], answer: ["LL", "RRRRR"] },
    { id: "s3", people: 2, len: 12, rows: ["..##", "..#G", "#.Y.", "#T##", "S.ot"], answer: ["RRRLR", "RRDLUURRU"] },
    { id: "s4", people: 2, len: 13, rows: [".#t..", "A..#S", ".#Y##", "G#a.."], answer: ["ULLDWDD", "RRULLDLLDD"] },
    { id: "s2", people: 2, len: 13, rows: ["GT..", "###A", "..#.", "t.>a", "#S#."], answer: ["ULRRR", "RURRUUULLL"] },
    { id: "s7", people: 2, len: 15, rows: ["S#...", "t#.G.", "Y#A##", "aT..."], answer: ["WWWWDUDDD", "DUDDRDRRLUUR"] },
    { id: "g", people: 2, len: 16, rows: ["....a", "#X#..", "..#B#", "Sx#.G", "A####", "..b.."], answer: ["WWWWWWWDDRR", "RUUURRRWWLDDDR"] },
    { id: "s8", people: 2, len: 16, rows: [".Tb.", ".##Y", "B#t.", "G#S#"], answer: ["WWURLRLRUUL", "URRUULLLRRDDD"] },
    { id: "i", people: 2, len: 23, rows: ["...A.", "b..#.", ".###B", "...#.", "...#G", "##a##", "..o.S"], answer: ["WLLWWWWWWWWUULLUUU", "LLUULLUUURRURRWWWDDDD"] },
  ] },
  { name: "세 사람", levels: [
    { id: "j", people: 3, len: 15, rows: ["###Sa.", ".#..#.", ".####A", "G#.#.b", ".A.B.."], answer: ["R", "RWWRDDD", "RRDDDLDLLLLU"] },
    { id: "p", people: 3, len: 12, rows: ["#.t#.", "b..T.", "##A#B", ".aS#G"], answer: ["WUUULDL", "L", "RRRUURRDD"] },
    { id: "k", people: 3, len: 15, rows: ["...##", "...AG", "a..#.", "B####", "...#.", ".b.oS"], answer: ["LLL", "LLLLUUU", "LLLLUUURRURR"] },
    { id: "l", people: 3, len: 14, rows: ["..Xb.", "..#Sx", "..#..", "#B###", "a..A.", "...#G"], answer: ["U", "ULLDDDDL", "ULLDDDDRRRD"] },
    { id: "m", people: 3, len: 13, rows: ["baS#.", "...C.", "...#A", "B###G", ".c.#."], answer: ["L", "LLDDDDR", "WWLLRRDRRDD"] },
    { id: "n", people: 3, len: 16, rows: ["G.#.b.", "#C#...", "..#.S.", "c.##a#", "A##...", "..B.#."], answer: ["RLUUDDD", "DDLDLLLUU", "DDLDLLLUURUUUL"] },
    { id: "o", people: 3, len: 17, rows: ["...C.b", ".a.#x.", "##B#..", "...##X", "A###.S", "G..#c."], answer: ["DL", "WWWUWUUULLLLD", "UULUULLDDWDLLDD"] },
  ] },
];
export const LEVELS = CHAPTERS.flatMap((c) => c.levels);
/** 예전 판(번호로 저장)에서 풀었던 기록을 옮길 때 쓴다 */
export const OLD = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o"];
