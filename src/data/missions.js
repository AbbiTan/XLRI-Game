// Story data. Positions are campus metres: [E, N] (east, north), the same
// coordinates as the campus model in reference/.
//
// Each stop: id, name (shown in HUD), sub (small caption), at [E,N], r (arrive
// radius, m), clip (assets/clips/<clip>.mp4 played on arrival), optional npc and
// dialogue lines [speaker, text]. "You" lines are the player.

export const CHAPTERS = [
  {
    id: 'c1',
    title: 'First Day',
    objective: 'Walk the campus tour',
    blurb: 'New student, new campus. Walk in through the Main Gate and see the old campus, from the XL plaza to the hostels.',
    poster: 'c1_03_xlri_sign_plaza',
    start: { at: [26, -334], heading: 0 },
    stops: [
      { id: 'gate', name: 'XLRI Main Gate', sub: 'Circuit House Gate', at: [23.5, -303], r: 5, clip: 'c1_01_main_gate',
        npc: { model: 'Worker_Male', at: [17.5, -305], face: 90, role: 'guard', anim: 'Idle' },
        dialogue: [['Guard', 'Good morning! New batch? Welcome to XLRI.'],
                   ['Guard', 'Walk up the main avenue. Everyone stops for a photo at the XL plaza.']] },
      { id: 'road', name: 'Campus Road', sub: 'Main avenue', at: [17.5, -262], r: 6, clip: 'c1_02_campus_road' },
      { id: 'plaza', name: 'XLRI Sign Plaza', sub: 'XL plaza and Fr Enright bust', at: [8.5, -188], r: 6, clip: 'c1_03_xlri_sign_plaza' },
      { id: 'lc1', name: 'Learning Centre', sub: 'LC1 forecourt garden', at: [-67.5, -247], r: 6, clip: 'c1_04_learning_centre' },
      { id: 'prof', name: 'Meet your professor', sub: 'Learning Centre', at: [-76.5, -241.5], r: 3.2, clip: 'c1_05_professor',
        npc: { model: 'Suit_Male', at: [-78.2, -241.5], face: 90, role: 'professor', anim: 'Idle', greet: 'Handshake' },
        dialogue: [['Professor', 'Ah, you must be from the new batch. Welcome!'],
                   ['You', 'Thank you, sir. It is good to finally be here.'],
                   ['Professor', 'Your first session is in Lecture Hall 1, just inside. Go on, have a look.']] },
      { id: 'lh1', name: 'Lecture Hall LH 1', sub: 'Inside Learning Centre 1', at: [-79.5, -233.5], r: 3.5, clip: 'c1_06_lecture_hall_lh1' },
      { id: 'jlt', name: 'JLT Lawn', sub: 'Fr Enright Residence', at: [-30, -272], r: 9, clip: 'c1_07_jlt_lawn' },
      { id: 'tata', name: 'Tata Auditorium', sub: 'Seats about a thousand', at: [92, -292.5], r: 7, clip: 'c1_08_tata_auditorium' },
      { id: 'bishu', name: 'Bishu Canteen', sub: 'Chai, Maggi and gossip', at: [47, -253], r: 5, clip: 'c1_09_bishu_canteen',
        npc: { model: 'Chef_Male', at: [48.6, -250.6], face: 230, role: 'vendor', anim: 'Idle' },
        dialogue: [['Bishu Da', 'Chai? First one is on the house for the new batch.'],
                   ['You', 'One chai, please.'],
                   ['Bishu Da', 'The hostels are down that way. Come back after class, the evening rush is the best part.']] },
      { id: 'hostelroad', name: 'Hostel Road', sub: 'Towards the residences', at: [-61, -287.5], r: 6, clip: 'c1_10_hostel_road',
        npc: { model: 'Casual2_Male', at: [-66, -285.5], face: 90, role: 'senior', anim: 'Wave' },
        dialogue: [['Senior', 'Hey! You found the hostel road. Mother Teresa Residence is right ahead.']] },
      { id: 'mtr', name: 'Mother Teresa Residence', sub: 'Women’s residence', at: [-84, -289.5], r: 6, clip: 'c1_11_mother_teresa' },
      { id: 'stthomas', name: 'St. Thomas Hostel', sub: 'Men’s residence', at: [-115, -297.5], r: 6, clip: 'c1_12_st_thomas' },
    ],
    outro: 'You have seen the old campus. Tomorrow: the new side.',
  },
  {
    id: 'c2',
    title: 'North Campus',
    objective: 'Walk to the New Hostel',
    blurb: 'Leave the old campus behind. Past the library and the faculty houses to Learning Centre 2, the International Centre and the New Hostel.',
    poster: 'c2_05_international_centre',
    start: { at: [12, -186], heading: 90 },
    stops: [
      { id: 'libroad', name: 'Library Road', sub: 'Old Campus', at: [32, -174], r: 6, clip: 'c2_01_library_road' },
      { id: 'facres', name: 'Faculty Residences', sub: 'West link road', at: [18.5, -109], r: 7, clip: 'c2_02_faculty_residences' },
      { id: 'newside', name: 'Road to the New Side', sub: 'Past the GMP lawns', at: [9.5, 14], r: 7, clip: 'c2_03_road_new_side',
        npc: { model: 'Casual_Female', at: [12, 18], face: 200, role: 'student', anim: 'Talk' },
        dialogue: [['Student', 'Going to LC2? Keep straight past the faculty towers, you can’t miss the glass front.']] },
      { id: 'lc2', name: 'Learning Centre 2', sub: 'LC2', at: [36, 236], r: 7, clip: 'c3_alt_lc2_ramp' },
      { id: 'ic', name: 'International Centre', sub: 'Guest rooms and conferences', at: [79, 309], r: 7, clip: 'c3_alt_international_centre' },
      { id: 'atrium', name: 'LC2 Atrium', sub: 'Inside Learning Centre 2', at: [6, 290], r: 5, clip: 'c2_06_lc2_atrium' },
      { id: 'marine', name: 'Marine Drive Gate', sub: 'By the river', at: [31, 379], r: 7, clip: 'c2_07_marine_drive_gate' },
      { id: 'newhostel', name: 'New Hostel', sub: 'Father Abraham Residence', at: [10.5, 338], r: 6, clip: 'c3_alt_new_hostel_entrance',
        npc: { model: 'Casual3_Female', at: [8.5, 335.5], face: 70, role: 'friend', anim: 'Wave' },
        dialogue: [['Friend', 'You made it all the way to the new hostel! The view of the river from the top floor is something.'],
                   ['You', 'Long walk. Worth it, though.']] },
    ],
    outro: 'North campus done. Time to head back.',
  },
  {
    id: 'c3',
    title: 'Home Run',
    objective: 'Walk back to the Main Gate',
    blurb: 'All the way back south along the east avenue, past the MDP Building, and out through the Main Gate.',
    poster: 'c3_10_main_gate_exit',
    start: { at: [8, 336], heading: 180 },
    stops: [
      { id: 'mdp', name: 'MDP Building', sub: 'MDP Reception', at: [108.5, -167], r: 7, clip: 'c3_09_mdp_building' },
      { id: 'exit', name: 'Main Gate', sub: 'Exit', at: [23, -309], r: 6, clip: 'c3_10_main_gate_exit',
        npc: { model: 'Worker_Male', at: [17.5, -305], face: 90, role: 'guard', anim: 'Wave' },
        dialogue: [['Guard', 'Done for the day? See you tomorrow!']] },
    ],
    outro: 'That is the whole campus, end to end. Free roam is unlocked.',
  },
];

// Named spots for the GTA-style area names (bottom right) while exploring.
export const AREAS = [
  ['XLRI Main Gate', [24, -310], 14], ['Campus Road', [16, -255], 22], ['XLRI Sign Plaza', [13, -183], 14],
  ['Sir Jehangir Ghandy Library', [55, -168], 22], ['Admin Building', [-24, -228], 22], ['Learning Centre 1', [-100, -238], 32],
  ['JLT Lawn', [-30, -272], 18], ['Fr Enright Residence', [-5, -290], 18], ['Tata Auditorium', [90, -275], 32],
  ['Bishu Canteen', [50, -250], 12], ['Mother Teresa Residence', [-84, -300], 16], ['St. Thomas Hostel', [-140, -305], 22],
  ['Gymnasium', [-108, -317], 12], ['Football Ground', [115, -355], 40], ['MDP Residence', [130, -165], 22],
  ['XCEED', [144, -233], 15], ['Fr Guidera Residence', [151, -278], 15], ['Faculty Residences', [10, -70], 45],
  ['Scholar Building', [158, -50], 30], ['GMP Lawns', [62, 110], 35], ['GMP Blocks', [102, 120], 30],
  ['Faculty Towers', [-8, 107], 40], ['Xavier’s Park', [60, 235], 25], ['Learning Centre 2', [5, 249], 40],
  ['International Centre', [102, 320], 35], ['Fr Tome Jesuit Residence', [96, 218], 18], ['New Hostel', [-20, 360], 40],
  ['Marine Drive Gate', [36, 388], 15], ['Central Park', [53, 320], 20],
];
