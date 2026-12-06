// Written by design/tools/room-views-data.mjs --room room-a from the room views' files (design/room-views/, PR #335) and
// the release candidate's manifest (room-views-1.1.0): do not edit by hand.
//
// Room A's five painted views, for the room scene's painted path. Every number is in the plate's pixels (1024 x 1536):
// a phone shows the same `camera.across` pixels across, centred on the row `camera.middle`, so it only scales and
// moves the plate. Each picture is reached through the CSS property its art bundle defines; `box` is where the web copy
// lies on the plate. Every picture is AI-generated: cut from the image tool's room pictures. The people are drawn by
// code and are not here; `places` says where each stands in this view (everyone but the viewer, whose eyes the view is,
// and whoever stands out of it), and `order` how the people and the front parts are drawn, far to near: a front part
// is the piece of furniture nearer than the person just before it. `fronts` gives the columns each place's parts are
// cut to (version 2: the people module's reach, widened by the brace and 16 px), and the module they came from. A viewer with no place in the room sees view A: the
// owner's rule (6 December 2026, about 17:33 UTC, recorded on #280).

export const ROOM_VIEWS_ROOM_A = Object.freeze({
 "room": "room-a",
 "release": "room-views-1.1.0",
 "plateSize": [
  1024,
  1536
 ],
 "cut": [
  84,
  0,
  940,
  1536
 ],
 "setView": "A",
 "views": {
  "A": {
   "from": "A1",
   "camera": {
    "across": 854.61,
    "middle": 767.45
   },
   "pictures": [
    {
     "id": "ra-A-4-frame",
     "kind": "plate",
     "property": "--rv-room-a-a-ra-A-4-frame",
     "file": "room-a/a/ra-A-4-frame.webp",
     "box": [
      84,
      0,
      940,
      1536
     ],
     "bytes": 435952,
     "sha256": "d47eca493d381517302e83943126ea510836f1d66c74881e9a613dd29fcdec99"
    },
    {
     "id": "front-A3-floor-hatch",
     "kind": "band",
     "property": "--rv-room-a-a-front-A3-floor-hatch",
     "file": "room-a/a/front-A3-floor-hatch.webp",
     "box": [
      251,
      1119,
      544,
      1314
     ],
     "bytes": 61768,
     "sha256": "a51cd00546fd1b7e23b7eef6b9571a82dc2ced5e87308583d7132e3ccf210695"
    },
    {
     "id": "front-A3-hatch-lid",
     "kind": "band",
     "property": "--rv-room-a-a-front-A3-hatch-lid",
     "file": "room-a/a/front-A3-hatch-lid.webp",
     "box": [
      250,
      987,
      399,
      1178
     ],
     "bytes": 36532,
     "sha256": "468c77d0f2628ec3c73fcdff42e27515a06eb82ffbdf39b24256f941b0616b6e"
    },
    {
     "id": "front-A3-food-capsule",
     "kind": "band",
     "property": "--rv-room-a-a-front-A3-food-capsule",
     "file": "room-a/a/front-A3-food-capsule.webp",
     "box": [
      250,
      723,
      283,
      854
     ],
     "bytes": 7084,
     "sha256": "dfe160cd84aff5ebab37f472c964c84e4fce238d2032fe3e26081cbb720e2761"
    },
    {
     "id": "front-A5-floor-hatch",
     "kind": "band",
     "property": "--rv-room-a-a-front-A5-floor-hatch",
     "file": "room-a/a/front-A5-floor-hatch.webp",
     "box": [
      301,
      1299,
      571,
      1498
     ],
     "bytes": 33998,
     "sha256": "f04c09e69eb2c0f6a2d91ed6f89b6e10fa257b5731eafc7481003a1e9ce1788c"
    },
    {
     "id": "front-A5-toolbox",
     "kind": "band",
     "property": "--rv-room-a-a-front-A5-toolbox",
     "file": "room-a/a/front-A5-toolbox.webp",
     "box": [
      382,
      1318,
      597,
      1536
     ],
     "bytes": 62262,
     "sha256": "0e69e67cf3faee7ba37af4f8a77933c18ddaf003aa1efab54ebd1b4ac167ee21"
    },
    {
     "id": "extend-top",
     "kind": "extend",
     "property": "--rv-room-a-a-extend-top",
     "file": "room-a/a/extend-top.webp",
     "box": [
      84,
      -200,
      940,
      0
     ],
     "bytes": 3502,
     "sha256": "8eb6bb3f197349bb3bad720dc626cda5e22987dfc83c0ecb91ece76bcceb922e"
    },
    {
     "id": "extend-bottom",
     "kind": "extend",
     "property": "--rv-room-a-a-extend-bottom",
     "file": "room-a/a/extend-bottom.webp",
     "box": [
      84,
      1536,
      940,
      1736
     ],
     "bytes": 3640,
     "sha256": "65b33d2fe8c8ec89af0e217abd4bca49f80a40409994a535782a9c2ed761cb05"
    }
   ],
   "order": [
    "A3",
    "front-A3-floor-hatch",
    "front-A3-hatch-lid",
    "front-A3-food-capsule",
    "A2",
    "A5",
    "front-A5-floor-hatch",
    "front-A5-toolbox"
   ],
   "places": {
    "A2": {
     "crew": "c8",
     "pose": "think",
     "feet": [
      834.45,
      1059.49
     ],
     "head": [
      826.78,
      755.78
     ],
     "headR": 46.46,
     "unit": 1.549,
     "press": [
      829.85,
      809.69
     ],
     "side": 96.42
    },
    "A3": {
     "crew": "c9",
     "pose": "wallPanelBack",
     "feet": [
      502.68,
      1057.52
     ],
     "head": [
      493.48,
      754.03
     ],
     "headR": 46.24,
     "unit": 1.5407,
     "press": [
      497.21,
      808.15
     ],
     "side": 96.42
    },
    "A5": {
     "crew": "c3",
     "pose": "floorSit",
     "feet": [
      224.17,
      1302.07
     ],
     "head": [
      224.17,
      1035.61
     ],
     "headR": 79.11,
     "unit": 2.6374,
     "press": [
      224.17,
      1120.19
     ],
     "side": 140.24
    }
   },
   "glass": {},
   "screens": [],
   "capsule": null,
   "keepClear": [],
   "fronts": {
    "version": 2,
    "reach": {
     "version": "room-people-0.2.0",
     "moduleSha256": "31891a7ab6c6d307fb668f015e1b83f540a70ed4b5058aa23aa2490a70bf16ac"
    },
    "columns": {
     "A3": [
      250,
      755
     ],
     "A2": [
      580,
      1024
     ],
     "A5": [
      0,
      641
     ]
    },
    "bracePx": 5,
    "padPx": 16
   }
  },
  "B": {
   "from": "A2",
   "camera": {
    "across": 854.61,
    "middle": 767.45
   },
   "pictures": [
    {
     "id": "ra-B-3c",
     "kind": "plate",
     "property": "--rv-room-a-b-ra-B-3c",
     "file": "room-a/b/ra-B-3c.webp",
     "box": [
      84,
      0,
      940,
      1536
     ],
     "bytes": 445942,
     "sha256": "5cbd745d6d41d6791f0ecd0ba72f279831aae56f7341dc6b6f1cef937396255c"
    },
    {
     "id": "front-A1-toolbox",
     "kind": "band",
     "property": "--rv-room-a-b-front-A1-toolbox",
     "file": "room-a/b/front-A1-toolbox.webp",
     "box": [
      668,
      1024,
      732,
      1038
     ],
     "bytes": 1594,
     "sha256": "edd3d63ea3f52dc4b449d1c9b95ca4fde36d6671414f2edc2578f7beb6fa7f9a"
    },
    {
     "id": "front-A5-floor-hatch",
     "kind": "band",
     "property": "--rv-room-a-b-front-A5-floor-hatch",
     "file": "room-a/b/front-A5-floor-hatch.webp",
     "box": [
      732,
      1073,
      940,
      1210
     ],
     "bytes": 36000,
     "sha256": "34c031358b2d08e88705e67fa33c734563961fd03470ed54392013cccc802113"
    },
    {
     "id": "front-A5-toolbox",
     "kind": "band",
     "property": "--rv-room-a-b-front-A5-toolbox",
     "file": "room-a/b/front-A5-toolbox.webp",
     "box": [
      589,
      1027,
      735,
      1162
     ],
     "bytes": 31566,
     "sha256": "bf780489f801a8dca4736b26e0c0684562c6250f5ecc2b862bed931443b0ce6d"
    },
    {
     "id": "front-A4-crates",
     "kind": "band",
     "property": "--rv-room-a-b-front-A4-crates",
     "file": "room-a/b/front-A4-crates.webp",
     "box": [
      84,
      930,
      182,
      1404
     ],
     "bytes": 60974,
     "sha256": "8c5abab71eb2d0ad16eadee31fc7f65efec66a6d79fb87a28f273bf30d8cc907"
    },
    {
     "id": "mask-window",
     "kind": "mask",
     "property": "--rv-room-a-b-mask-window",
     "file": "room-a/b/mask-window.webp",
     "box": [
      610,
      565,
      800,
      756
     ],
     "bytes": 894,
     "sha256": "b497f299e82d80788344e59e2e7f55386040ac14bfcbe670254745a96960460d"
    },
    {
     "id": "extend-top",
     "kind": "extend",
     "property": "--rv-room-a-b-extend-top",
     "file": "room-a/b/extend-top.webp",
     "box": [
      84,
      -200,
      940,
      0
     ],
     "bytes": 3702,
     "sha256": "691b0ab6108e404cb3735ae05d7876c0bcc1c5d2a59ab638240a9952f755cd9a"
    },
    {
     "id": "extend-bottom",
     "kind": "extend",
     "property": "--rv-room-a-b-extend-bottom",
     "file": "room-a/b/extend-bottom.webp",
     "box": [
      84,
      1536,
      940,
      1736
     ],
     "bytes": 3654,
     "sha256": "ed1be3713cc91e50fb8704d9dc67ea26a22e9875f5931c55f6970a2ae0890243"
    }
   ],
   "order": [
    "A1",
    "front-A1-toolbox",
    "A5",
    "front-A5-floor-hatch",
    "front-A5-toolbox",
    "A4",
    "front-A4-crates"
   ],
   "places": {
    "A1": {
     "crew": "c1",
     "pose": "consoleBack",
     "feet": [
      528.76,
      1048.54
     ],
     "head": [
      531.83,
      827.87
     ],
     "headR": 44.92,
     "unit": 1.4999,
     "press": [
      530.51,
      878.27
     ],
     "side": 96.42
    },
    "A4": {
     "crew": "c4",
     "pose": "leanCrates",
     "feet": [
      277.64,
      1283.23
     ],
     "head": [
      287.72,
      785.36
     ],
     "headR": 76.7,
     "unit": 2.5531,
     "press": [
      279.61,
      875.21
     ],
     "side": 140.24
    },
    "A5": {
     "crew": "c3",
     "pose": "floorSit",
     "feet": [
      841.24,
      1076.8
     ],
     "head": [
      841.24,
      912.46
     ],
     "headR": 48.87,
     "unit": 1.6273,
     "press": [
      841.24,
      964.61
     ],
     "side": 96.42
    }
   },
   "glass": {
    "window": {
     "glass": [
      [
       799.95,
       660.62
      ],
      [
       799.74,
       667.23
      ],
      [
       798.71,
       673.75
      ],
      [
       797.73,
       680.27
      ],
      [
       796.29,
       686.72
      ],
      [
       794.03,
       692.92
      ],
      [
       791.88,
       699.17
      ],
      [
       788.67,
       704.96
      ],
      [
       785.59,
       710.8
      ],
      [
       781.93,
       716.3
      ],
      [
       777.74,
       721.41
      ],
      [
       773.62,
       726.61
      ],
      [
       768.74,
       731.09
      ],
      [
       763.87,
       735.59
      ],
      [
       757.33,
       737.78
      ],
      [
       752.7,
       742.74
      ],
      [
       746.84,
       745.8
      ],
      [
       740.87,
       748.69
      ],
      [
       734.58,
       750.76
      ],
      [
       728.3,
       752.89
      ],
      [
       721.83,
       754.43
      ],
      [
       715.26,
       755.47
      ],
      [
       708.61,
       755.74
      ],
      [
       701.97,
       755.67
      ],
      [
       695.34,
       755.28
      ],
      [
       688.72,
       754.58
      ],
      [
       682.21,
       753.2
      ],
      [
       675.74,
       751.57
      ],
      [
       669.4,
       749.46
      ],
      [
       663.28,
       746.76
      ],
      [
       657.41,
       743.57
      ],
      [
       651.94,
       739.73
      ],
      [
       646.43,
       735.96
      ],
      [
       641.23,
       731.77
      ],
      [
       636.61,
       726.95
      ],
      [
       632.23,
       721.93
      ],
      [
       628.01,
       716.77
      ],
      [
       624.27,
       711.25
      ],
      [
       621.05,
       705.42
      ],
      [
       618.19,
       699.4
      ],
      [
       615.7,
       693.23
      ],
      [
       613.63,
       686.91
      ],
      [
       611.99,
       680.46
      ],
      [
       611.09,
       673.86
      ],
      [
       610.26,
       667.27
      ],
      [
       610.14,
       660.62
      ],
      [
       610.75,
       654.01
      ],
      [
       611.18,
       647.4
      ],
      [
       612.45,
       640.89
      ],
      [
       614.11,
       634.48
      ],
      [
       615.95,
       628.11
      ],
      [
       618.74,
       622.09
      ],
      [
       621.6,
       616.13
      ],
      [
       624.8,
       610.33
      ],
      [
       628.48,
       604.81
      ],
      [
       632.65,
       599.67
      ],
      [
       637.11,
       594.78
      ],
      [
       641.94,
       590.26
      ],
      [
       647.14,
       586.2
      ],
      [
       652.44,
       582.27
      ],
      [
       657.97,
       578.65
      ],
      [
       663.92,
       575.8
      ],
      [
       669.87,
       572.95
      ],
      [
       676.14,
       570.9
      ],
      [
       682.4,
       568.82
      ],
      [
       688.8,
       567.1
      ],
      [
       695.34,
       565.97
      ],
      [
       701.96,
       565.23
      ],
      [
       708.63,
       565.05
      ],
      [
       715.31,
       565.28
      ],
      [
       721.96,
       566.07
      ],
      [
       728.59,
       567.18
      ],
      [
       735.04,
       569.09
      ],
      [
       741.43,
       571.17
      ],
      [
       747.46,
       574.17
      ],
      [
       753.52,
       577.09
      ],
      [
       759.26,
       580.62
      ],
      [
       764.5,
       584.85
      ],
      [
       769.58,
       589.22
      ],
      [
       774.45,
       593.84
      ],
      [
       778.91,
       598.85
      ],
      [
       782.83,
       604.29
      ],
      [
       786.4,
       609.94
      ],
      [
       789.55,
       615.82
      ],
      [
       792.17,
       621.94
      ],
      [
       794.59,
       628.12
      ],
      [
       796.71,
       634.41
      ],
      [
       798.04,
       640.91
      ],
      [
       798.72,
       647.49
      ],
      [
       799.89,
       654.01
      ]
     ],
     "mask": "mask-window",
     "ellipse": {
      "centre": [
       705.28,
       660.51
      ],
      "semiAxes": [
       95.83,
       94.56
      ],
      "rotationDeg": -55.87
     },
     "grow": 1.0171
    }
   },
   "screens": [
    {
     "name": "left screen",
     "corners": [
      [
       413.82,
       778.37
      ],
      [
       502.79,
       778.58
      ],
      [
       502.35,
       832.4
      ],
      [
       412.42,
       831.28
      ]
     ],
     "box": [
      412,
      778,
      503,
      833
     ]
    },
    {
     "name": "right screen",
     "corners": [
      [
       523.86,
       779.06
      ],
      [
       617.78,
       779.23
      ],
      [
       616.15,
       831.35
      ],
      [
       521.91,
       830.9
      ]
     ],
     "box": [
      521,
      779,
      618,
      832
     ]
    }
   ],
   "capsule": null,
   "keepClear": [
    [
     412,
     778,
     503,
     833
    ],
    [
     521,
     779,
     618,
     832
    ],
    [
     610,
     565,
     800,
     756
    ]
   ],
   "fronts": {
    "version": 2,
    "reach": {
     "version": "room-people-0.2.0",
     "moduleSha256": "31891a7ab6c6d307fb668f015e1b83f540a70ed4b5058aa23aa2490a70bf16ac"
    },
    "columns": {
     "A1": [
      282,
      775
     ],
     "A5": [
      575,
      1024
     ],
     "A4": [
      0,
      682
     ]
    },
    "bracePx": 5,
    "padPx": 16
   }
  },
  "C": {
   "from": "A3",
   "camera": {
    "across": 854.61,
    "middle": 767.45
   },
   "pictures": [
    {
     "id": "ra-C-2c",
     "kind": "plate",
     "property": "--rv-room-a-c-ra-C-2c",
     "file": "room-a/c/ra-C-2c.webp",
     "box": [
      84,
      0,
      940,
      1536
     ],
     "bytes": 457304,
     "sha256": "43d11fc13fe95fbe9b0a5be5a9eb7946133c7ec6d22da67b8e41e1112e9794b7"
    },
    {
     "id": "front-A1-pc-workstation",
     "kind": "band",
     "property": "--rv-room-a-c-front-A1-pc-workstation",
     "file": "room-a/c/front-A1-pc-workstation.webp",
     "box": [
      886,
      897,
      940,
      1118
     ],
     "bytes": 15062,
     "sha256": "9c5ccc8caaf814c18e71e7ec87980f1065e31eea578793cb23d17736c9e4e2c0"
    },
    {
     "id": "front-A1-floor-hatch",
     "kind": "band",
     "property": "--rv-room-a-c-front-A1-floor-hatch",
     "file": "room-a/c/front-A1-floor-hatch.webp",
     "box": [
      874,
      1320,
      940,
      1471
     ],
     "bytes": 12482,
     "sha256": "91fb242f93a01ef1842d1a9911d5c478cd3fa00865f384192502e8f75d537eb7"
    },
    {
     "id": "front-A1-toolbox",
     "kind": "band",
     "property": "--rv-room-a-c-front-A1-toolbox",
     "file": "room-a/c/front-A1-toolbox.webp",
     "box": [
      884,
      1174,
      940,
      1321
     ],
     "bytes": 13244,
     "sha256": "adaae6f5d55a497a1fd5364148586ada24041ec382fea1481bcdcc6c257056f1"
    },
    {
     "id": "extend-top",
     "kind": "extend",
     "property": "--rv-room-a-c-extend-top",
     "file": "room-a/c/extend-top.webp",
     "box": [
      84,
      -200,
      940,
      0
     ],
     "bytes": 3830,
     "sha256": "94514b9b0f7c602bef03dd91d9ea99434ba55adfd081f40412dc7aa9d51ea2af"
    },
    {
     "id": "extend-bottom",
     "kind": "extend",
     "property": "--rv-room-a-c-extend-bottom",
     "file": "room-a/c/extend-bottom.webp",
     "box": [
      84,
      1536,
      940,
      1736
     ],
     "bytes": 3766,
     "sha256": "c598e328eab67a23f20042660dc96988740c102a996528f7b88652f7b0de502a"
    }
   ],
   "order": [
    "A1",
    "front-A1-pc-workstation",
    "front-A1-floor-hatch",
    "front-A1-toolbox",
    "A4",
    "A2"
   ],
   "places": {
    "A1": {
     "crew": "c1",
     "pose": "consoleBack",
     "feet": [
      833.13,
      1051.6
     ],
     "head": [
      836.2,
      828.97
     ],
     "headR": 45.36,
     "unit": 1.5135,
     "press": [
      834.89,
      879.81
     ],
     "side": 96.42
    },
    "A2": {
     "crew": "c8",
     "pose": "think",
     "feet": [
      228.77,
      1278.4
     ],
     "head": [
      216.06,
      782.29
     ],
     "headR": 76.04,
     "unit": 2.5312,
     "press": [
      221.1,
      870.38
     ],
     "side": 140.24
    },
    "A4": {
     "crew": "c4",
     "pose": "leanCrates",
     "feet": [
      501.15,
      1059.06
     ],
     "head": [
      507.51,
      757.31
     ],
     "headR": 46.46,
     "unit": 1.5473,
     "press": [
      502.47,
      811.66
     ],
     "side": 96.42
    }
   },
   "glass": {},
   "screens": [
    {
     "name": "screen",
     "corners": [
      [
       928.51,
       770.32
      ],
      [
       999.78,
       764.97
      ],
      [
       995.24,
       849.1
      ],
      [
       923.63,
       841.09
      ]
     ],
     "box": [
      923,
      764,
      1000,
      850
     ]
    }
   ],
   "capsule": null,
   "keepClear": [
    [
     923,
     764,
     1000,
     850
    ]
   ],
   "fronts": {
    "version": 2,
    "reach": {
     "version": "room-people-0.2.0",
     "moduleSha256": "31891a7ab6c6d307fb668f015e1b83f540a70ed4b5058aa23aa2490a70bf16ac"
    },
    "columns": {
     "A1": [
      584,
      1024
     ],
     "A4": [
      247,
      755
     ],
     "A2": [
      0,
      630
     ]
    },
    "bracePx": 5,
    "padPx": 16
   }
  },
  "D": {
   "from": "A4",
   "camera": {
    "across": 854.61,
    "middle": 767.45
   },
   "pictures": [
    {
     "id": "ra-D-4c",
     "kind": "plate",
     "property": "--rv-room-a-d-ra-D-4c",
     "file": "room-a/d/ra-D-4c.webp",
     "box": [
      84,
      0,
      940,
      1536
     ],
     "bytes": 507796,
     "sha256": "a9b3e5e4a02ab15a6da8a0e932ca2da8abe3928cb53b92e89de2f057bb48fd18"
    },
    {
     "id": "front-A5-pc-workstation",
     "kind": "band",
     "property": "--rv-room-a-d-front-A5-pc-workstation",
     "file": "room-a/d/front-A5-pc-workstation.webp",
     "box": [
      246,
      923,
      334,
      1219
     ],
     "bytes": 39444,
     "sha256": "802acf13c3cc9efd2c2245130168ed8aae93891323adf7b36b6b51ac9f731cb8"
    },
    {
     "id": "front-A5-floor-hatch",
     "kind": "band",
     "property": "--rv-room-a-d-front-A5-floor-hatch",
     "file": "room-a/d/front-A5-floor-hatch.webp",
     "box": [
      489,
      1055,
      695,
      1206
     ],
     "bytes": 19994,
     "sha256": "40df3b9a6843f37a75ef0bfd0b280fa715d1f8d1a1ff83c1f50206284341efb4"
    },
    {
     "id": "front-A5-toolbox",
     "kind": "band",
     "property": "--rv-room-a-d-front-A5-toolbox",
     "file": "room-a/d/front-A5-toolbox.webp",
     "box": [
      385,
      1078,
      542,
      1218
     ],
     "bytes": 32972,
     "sha256": "b4eadd498d4f524f818c8eaf4ed529c4bdf3e8142f93a615948ff3ab3c298f3f"
    },
    {
     "id": "front-A3-floor-hatch",
     "kind": "band",
     "property": "--rv-room-a-d-front-A3-floor-hatch",
     "file": "room-a/d/front-A3-floor-hatch.webp",
     "box": [
      568,
      1085,
      672,
      1208
     ],
     "bytes": 14910,
     "sha256": "b153e01a4cc57778213a81f92ddc41b71b47fb7627c2c9c379116545a7619468"
    },
    {
     "id": "front-A1-pc-workstation",
     "kind": "band",
     "property": "--rv-room-a-d-front-A1-pc-workstation",
     "file": "room-a/d/front-A1-pc-workstation.webp",
     "box": [
      84,
      1340,
      94,
      1356
     ],
     "bytes": 352,
     "sha256": "a498a6f2ce6612b1868845a213e1a5a09b91cd75c4b4b02fde7cf077524bf08a"
    },
    {
     "id": "mask-window",
     "kind": "mask",
     "property": "--rv-room-a-d-mask-window",
     "file": "room-a/d/mask-window.webp",
     "box": [
      190,
      526,
      374,
      754
     ],
     "bytes": 1016,
     "sha256": "e90454949c65cd9764ceb917f096d9d0155a712329774b200dde2c3e4fbc0bf1"
    },
    {
     "id": "extend-top",
     "kind": "extend",
     "property": "--rv-room-a-d-extend-top",
     "file": "room-a/d/extend-top.webp",
     "box": [
      84,
      -200,
      940,
      0
     ],
     "bytes": 3718,
     "sha256": "1f1c8401d2c898b418f294f3d112a0e102a419a8b01db9a12fb7b9121698ac97"
    },
    {
     "id": "extend-bottom",
     "kind": "extend",
     "property": "--rv-room-a-d-extend-bottom",
     "file": "room-a/d/extend-bottom.webp",
     "box": [
      84,
      1536,
      940,
      1736
     ],
     "bytes": 3592,
     "sha256": "f6122607743f7f525f9d28e4f8dc1dc704a9e0f0c0759ee19b0c73dd7c7c7588"
    }
   ],
   "order": [
    "A5",
    "front-A5-pc-workstation",
    "front-A5-floor-hatch",
    "front-A5-toolbox",
    "A3",
    "front-A3-floor-hatch",
    "A1",
    "front-A1-pc-workstation"
   ],
   "places": {
    "A1": {
     "crew": "c1",
     "pose": "consoleBack",
     "feet": [
      241.48,
      1323.98
     ],
     "head": [
      246.96,
      921.88
     ],
     "headR": 81.95,
     "unit": 2.7352,
     "press": [
      244.77,
      1013.7
     ],
     "side": 140.24
    },
    "A3": {
     "crew": "c9",
     "pose": "wallPanelBack",
     "feet": [
      839.93,
      1085.35
     ],
     "head": [
      829.85,
      757.31
     ],
     "headR": 49.96,
     "unit": 1.6649,
     "press": [
      833.79,
      815.82
     ],
     "side": 96.42
    },
    "A5": {
     "crew": "c3",
     "pose": "floorSit",
     "feet": [
      500.49,
      1059.49
     ],
     "head": [
      500.49,
      903.03
     ],
     "headR": 46.46,
     "unit": 1.549,
     "press": [
      500.49,
      952.56
     ],
     "side": 96.42
    }
   },
   "glass": {
    "window": {
     "glass": [
      [
       373.78,
       638.53
      ],
      [
       373.84,
       644.96
      ],
      [
       373.88,
       651.46
      ],
      [
       373.47,
       657.99
      ],
      [
       372.57,
       664.53
      ],
      [
       371.14,
       671.01
      ],
      [
       369.78,
       677.66
      ],
      [
       367.92,
       684.28
      ],
      [
       365.66,
       690.87
      ],
      [
       362.83,
       697.34
      ],
      [
       359.53,
       703.68
      ],
      [
       355.75,
       709.86
      ],
      [
       351.85,
       716.24
      ],
      [
       346.97,
       721.83
      ],
      [
       341.98,
       727.63
      ],
      [
       336.28,
       732.75
      ],
      [
       330.41,
       738.01
      ],
      [
       323.58,
       741.73
      ],
      [
       315.96,
       743.41
      ],
      [
       309.32,
       748.58
      ],
      [
       301.67,
       750.74
      ],
      [
       293.82,
       752.12
      ],
      [
       285.87,
       752.84
      ],
      [
       278.04,
       748.44
      ],
      [
       270.14,
       750.28
      ],
      [
       262.65,
       747.61
      ],
      [
       255.44,
       744.58
      ],
      [
       248.68,
       740.72
      ],
      [
       242.27,
       736.58
      ],
      [
       236.3,
       731.98
      ],
      [
       230.5,
       727.52
      ],
      [
       225.46,
       722.18
      ],
      [
       220.65,
       716.89
      ],
      [
       217.16,
       710.41
      ],
      [
       213.54,
       704.52
      ],
      [
       209.03,
       699.65
      ],
      [
       205.97,
       693.68
      ],
      [
       203.16,
       687.72
      ],
      [
       200.44,
       681.83
      ],
      [
       198.3,
       675.74
      ],
      [
       196.15,
       669.73
      ],
      [
       194.37,
       663.62
      ],
      [
       192.98,
       657.42
      ],
      [
       192.19,
       651.13
      ],
      [
       191.37,
       644.86
      ],
      [
       190.23,
       638.53
      ],
      [
       190.32,
       632.12
      ],
      [
       190.43,
       625.67
      ],
      [
       191.06,
       619.22
      ],
      [
       191.43,
       612.59
      ],
      [
       192.52,
       606
      ],
      [
       194.42,
       599.58
      ],
      [
       196.31,
       593.03
      ],
      [
       198.36,
       586.33
      ],
      [
       201,
       579.76
      ],
      [
       203.97,
       573.15
      ],
      [
       207.35,
       566.55
      ],
      [
       211.29,
       560.12
      ],
      [
       216.01,
       554.22
      ],
      [
       221.03,
       548.3
      ],
      [
       226.43,
       542.48
      ],
      [
       232.66,
       537.6
      ],
      [
       239.25,
       533
      ],
      [
       246.87,
       530.77
      ],
      [
       254.46,
       528.54
      ],
      [
       262.3,
       527.48
      ],
      [
       270.14,
       526.84
      ],
      [
       277.99,
       527.15
      ],
      [
       285.75,
       527.83
      ],
      [
       293.39,
       529.08
      ],
      [
       300.81,
       531.19
      ],
      [
       307.92,
       534.09
      ],
      [
       314.82,
       537.15
      ],
      [
       321.24,
       541.11
      ],
      [
       327.36,
       545.27
      ],
      [
       332.97,
       550.03
      ],
      [
       338.18,
       555.06
      ],
      [
       343.08,
       560.2
      ],
      [
       347.67,
       565.47
      ],
      [
       351.67,
       571.13
      ],
      [
       355.14,
       577.05
      ],
      [
       358.43,
       582.91
      ],
      [
       361.47,
       588.8
      ],
      [
       364.06,
       594.83
      ],
      [
       366.36,
       600.91
      ],
      [
       368.18,
       607.12
      ],
      [
       369.89,
       613.29
      ],
      [
       371.23,
       619.54
      ],
      [
       372.62,
       625.77
      ],
      [
       373.26,
       632.14
      ]
     ],
     "mask": "mask-window",
     "ellipse": {
      "centre": [
       282.02,
       638.48
      ],
      "semiAxes": [
       90.99,
       112.92
      ],
      "rotationDeg": -9.31
     },
     "grow": 1.0368
    }
   },
   "screens": [
    {
     "name": "left screen",
     "corners": [
      [
       4.33,
       890.34
      ],
      [
       105.25,
       878
      ],
      [
       106.84,
       956.34
      ],
      [
       6.05,
       977.58
      ]
     ],
     "box": [
      4,
      878,
      107,
      978
     ]
    },
    {
     "name": "right screen",
     "corners": [
      [
       127.7,
       875.51
      ],
      [
       223.11,
       864.22
      ],
      [
       223.62,
       934
      ],
      [
       129.76,
       951.91
      ]
     ],
     "box": [
      127,
      864,
      224,
      952
     ]
    }
   ],
   "capsule": null,
   "keepClear": [
    [
     4,
     878,
     107,
     978
    ],
    [
     127,
     864,
     224,
     952
    ],
    [
     190,
     526,
     374,
     753
    ]
   ],
   "fronts": {
    "version": 2,
    "reach": {
     "version": "room-people-0.2.0",
     "moduleSha256": "31891a7ab6c6d307fb668f015e1b83f540a70ed4b5058aa23aa2490a70bf16ac"
    },
    "columns": {
     "A5": [
      246,
      754
     ],
     "A3": [
      568,
      1024
     ],
     "A1": [
      0,
      673
     ]
    },
    "bracePx": 5,
    "padPx": 16
   }
  },
  "E": {
   "from": "A5",
   "camera": {
    "across": 854.61,
    "middle": 767.45
   },
   "pictures": [
    {
     "id": "ra-E-2c",
     "kind": "plate",
     "property": "--rv-room-a-e-ra-E-2c",
     "file": "room-a/e/ra-E-2c.webp",
     "box": [
      84,
      0,
      940,
      1536
     ],
     "bytes": 486030,
     "sha256": "46d29020caa907205652a3b896be837b68b5703365622f9e8d1bda69233b6edb"
    },
    {
     "id": "front-A4-crates",
     "kind": "band",
     "property": "--rv-room-a-e-front-A4-crates",
     "file": "room-a/e/front-A4-crates.webp",
     "box": [
      840,
      842,
      940,
      1134
     ],
     "bytes": 35772,
     "sha256": "caee75ab895059667d26b71315ab067062412c2e342b09ebc27132b5a8097fc1"
    },
    {
     "id": "front-A3-electrical-cabinet",
     "kind": "band",
     "property": "--rv-room-a-e-front-A3-electrical-cabinet",
     "file": "room-a/e/front-A3-electrical-cabinet.webp",
     "box": [
      84,
      588,
      98,
      1007
     ],
     "bytes": 3202,
     "sha256": "c27e2e248cdf36edb19c16c5bf38f82d38638b2820d2c9569438ab0c33d2d17a"
    },
    {
     "id": "extend-top",
     "kind": "extend",
     "property": "--rv-room-a-e-extend-top",
     "file": "room-a/e/extend-top.webp",
     "box": [
      84,
      -200,
      940,
      0
     ],
     "bytes": 3772,
     "sha256": "c4c717c1ba5978120505955b37329de3161c6ccf1b8b1ee48d9d3fb539505122"
    },
    {
     "id": "extend-bottom",
     "kind": "extend",
     "property": "--rv-room-a-e-extend-bottom",
     "file": "room-a/e/extend-bottom.webp",
     "box": [
      84,
      1536,
      940,
      1736
     ],
     "bytes": 4010,
     "sha256": "3d4ff7f3a907d682e486d313021d54f02d23d3b5f11adab98a666be4ecfd1b6c"
    }
   ],
   "order": [
    "A2",
    "A4",
    "front-A4-crates",
    "A3",
    "front-A3-electrical-cabinet"
   ],
   "places": {
    "A2": {
     "crew": "c8",
     "pose": "think",
     "feet": [
      466.31,
      1044.59
     ],
     "head": [
      459.08,
      754.03
     ],
     "headR": 44.48,
     "unit": 1.4831,
     "press": [
      461.93,
      805.52
     ],
     "side": 96.42
    },
    "A3": {
     "crew": "c9",
     "pose": "wallPanelBack",
     "feet": [
      235.56,
      1239.4
     ],
     "head": [
      221.32,
      775.28
     ],
     "headR": 70.78,
     "unit": 2.3559,
     "press": [
      227.02,
      858.11
     ],
     "side": 131.04
    },
    "A4": {
     "crew": "c4",
     "pose": "leanCrates",
     "feet": [
      803.33,
      1052.7
     ],
     "head": [
      809.47,
      756.44
     ],
     "headR": 45.58,
     "unit": 1.519,
     "press": [
      804.65,
      809.9
     ],
     "side": 96.42
    }
   },
   "glass": {},
   "screens": [],
   "capsule": null,
   "keepClear": [],
   "fronts": {
    "version": 2,
    "reach": {
     "version": "room-people-0.2.0",
     "moduleSha256": "31891a7ab6c6d307fb668f015e1b83f540a70ed4b5058aa23aa2490a70bf16ac"
    },
    "columns": {
     "A2": [
      222,
      710
     ],
     "A4": [
      554,
      1024
     ],
     "A3": [
      0,
      610
     ]
    },
    "bracePx": 5,
    "padPx": 16
   }
  }
 }
});
