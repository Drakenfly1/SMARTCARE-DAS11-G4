import { Component, input } from '@angular/core';
// Selected Lucide icons, distributed under the ISC license (see public/licenses/lucide.txt).
type Shape = {tag:string; [key:string]:string};
const icons:Record<string,Shape[]> = {
  "bell": [
    {
      "tag": "path",
      "d": "M10.268 21a2 2 0 0 0 3.464 0"
    },
    {
      "tag": "path",
      "d": "M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"
    }
  ],
  "home": [
    {
      "tag": "path",
      "d": "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"
    },
    {
      "tag": "path",
      "d": "M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
    }
  ],
  "calendar": [
    {
      "tag": "path",
      "d": "M8 2v4"
    },
    {
      "tag": "path",
      "d": "M16 2v4"
    },
    {
      "tag": "rect",
      "width": "18",
      "height": "18",
      "x": "3",
      "y": "4",
      "rx": "2"
    },
    {
      "tag": "path",
      "d": "M3 10h18"
    },
    {
      "tag": "path",
      "d": "M8 14h.01"
    },
    {
      "tag": "path",
      "d": "M12 14h.01"
    },
    {
      "tag": "path",
      "d": "M16 14h.01"
    },
    {
      "tag": "path",
      "d": "M8 18h.01"
    },
    {
      "tag": "path",
      "d": "M12 18h.01"
    },
    {
      "tag": "path",
      "d": "M16 18h.01"
    }
  ],
  "users": [
    {
      "tag": "path",
      "d": "M18 21a8 8 0 0 0-16 0"
    },
    {
      "tag": "circle",
      "cx": "10",
      "cy": "8",
      "r": "5"
    },
    {
      "tag": "path",
      "d": "M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"
    }
  ],
  "doctor": [
    {
      "tag": "path",
      "d": "M11 2v2"
    },
    {
      "tag": "path",
      "d": "M5 2v2"
    },
    {
      "tag": "path",
      "d": "M5 3H4a2 2 0 0 0-2 2v4a6 6 0 0 0 12 0V5a2 2 0 0 0-2-2h-1"
    },
    {
      "tag": "path",
      "d": "M8 15a6 6 0 0 0 12 0v-3"
    },
    {
      "tag": "circle",
      "cx": "20",
      "cy": "10",
      "r": "2"
    }
  ],
  "file": [
    {
      "tag": "path",
      "d": "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"
    },
    {
      "tag": "path",
      "d": "M14 2v5a1 1 0 0 0 1 1h5"
    },
    {
      "tag": "path",
      "d": "M10 9H8"
    },
    {
      "tag": "path",
      "d": "M16 13H8"
    },
    {
      "tag": "path",
      "d": "M16 17H8"
    }
  ],
  "pill": [
    {
      "tag": "path",
      "d": "m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"
    },
    {
      "tag": "path",
      "d": "m8.5 8.5 7 7"
    }
  ],
  "box": [
    {
      "tag": "path",
      "d": "M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"
    },
    {
      "tag": "path",
      "d": "M12 22V12"
    },
    {
      "tag": "polyline",
      "points": "3.29 7 12 12 20.71 7"
    },
    {
      "tag": "path",
      "d": "m7.5 4.27 9 5.15"
    }
  ],
  "check": [
    {
      "tag": "path",
      "d": "M20 6 9 17l-5-5"
    }
  ],
  "chart": [
    {
      "tag": "path",
      "d": "M12 16v5"
    },
    {
      "tag": "path",
      "d": "M16 14v7"
    },
    {
      "tag": "path",
      "d": "M20 10v11"
    },
    {
      "tag": "path",
      "d": "m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15"
    },
    {
      "tag": "path",
      "d": "M4 18v3"
    },
    {
      "tag": "path",
      "d": "M8 14v7"
    }
  ],
  "network": [
    {
      "tag": "rect",
      "x": "16",
      "y": "16",
      "width": "6",
      "height": "6",
      "rx": "1"
    },
    {
      "tag": "rect",
      "x": "2",
      "y": "16",
      "width": "6",
      "height": "6",
      "rx": "1"
    },
    {
      "tag": "rect",
      "x": "9",
      "y": "2",
      "width": "6",
      "height": "6",
      "rx": "1"
    },
    {
      "tag": "path",
      "d": "M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"
    },
    {
      "tag": "path",
      "d": "M12 12V8"
    }
  ],
  "logout": [
    {
      "tag": "path",
      "d": "m16 17 5-5-5-5"
    },
    {
      "tag": "path",
      "d": "M21 12H9"
    },
    {
      "tag": "path",
      "d": "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
    }
  ],
  "menu": [
    {
      "tag": "path",
      "d": "M4 5h16"
    },
    {
      "tag": "path",
      "d": "M4 12h16"
    },
    {
      "tag": "path",
      "d": "M4 19h16"
    }
  ],
  "arrow": [
    {
      "tag": "path",
      "d": "M5 12h14"
    },
    {
      "tag": "path",
      "d": "m12 5 7 7-7 7"
    }
  ],
  "refresh": [
    {
      "tag": "path",
      "d": "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"
    },
    {
      "tag": "path",
      "d": "M21 3v5h-5"
    },
    {
      "tag": "path",
      "d": "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"
    },
    {
      "tag": "path",
      "d": "M8 16H3v5"
    }
  ],
  "plus": [
    {
      "tag": "path",
      "d": "M5 12h14"
    },
    {
      "tag": "path",
      "d": "M12 5v14"
    }
  ],
  "clock": [
    {
      "tag": "circle",
      "cx": "12",
      "cy": "12",
      "r": "10"
    },
    {
      "tag": "path",
      "d": "M12 6v6l4 2"
    }
  ],
  "alert": [
    {
      "tag": "path",
      "d": "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"
    },
    {
      "tag": "path",
      "d": "M12 9v4"
    },
    {
      "tag": "path",
      "d": "M12 17h.01"
    }
  ],
  "shield": [
    {
      "tag": "path",
      "d": "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"
    },
    {
      "tag": "path",
      "d": "m9 12 2 2 4-4"
    }
  ],
  "search": [
    {
      "tag": "path",
      "d": "m21 21-4.34-4.34"
    },
    {
      "tag": "circle",
      "cx": "11",
      "cy": "11",
      "r": "8"
    }
  ],
  "close": [
    {
      "tag": "path",
      "d": "M18 6 6 18"
    },
    {
      "tag": "path",
      "d": "m6 6 12 12"
    }
  ],
  "heart": [
    {
      "tag": "path",
      "d": "M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"
    },
    {
      "tag": "path",
      "d": "M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"
    }
  ],
  "chevron": [
    {
      "tag": "path",
      "d": "m9 18 6-6-6-6"
    }
  ],
  "panel": [
    {
      "tag": "rect",
      "width": "18",
      "height": "18",
      "x": "3",
      "y": "3",
      "rx": "2"
    },
    {
      "tag": "path",
      "d": "M9 3v18"
    },
    {
      "tag": "path",
      "d": "m16 15-3-3 3-3"
    }
  ],
  "external": [
    {
      "tag": "path",
      "d": "M7 7h10v10"
    },
    {
      "tag": "path",
      "d": "M7 17 17 7"
    }
  ],
  "grid": [
    {
      "tag": "rect",
      "width": "7",
      "height": "7",
      "x": "3",
      "y": "3",
      "rx": "1"
    },
    {
      "tag": "rect",
      "width": "7",
      "height": "7",
      "x": "14",
      "y": "3",
      "rx": "1"
    },
    {
      "tag": "rect",
      "width": "7",
      "height": "7",
      "x": "14",
      "y": "14",
      "rx": "1"
    },
    {
      "tag": "rect",
      "width": "7",
      "height": "7",
      "x": "3",
      "y": "14",
      "rx": "1"
    }
  ],
  "folder": [
    {
      "tag": "path",
      "d": "M10.638 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v3.417"
    },
    {
      "tag": "path",
      "d": "M14.62 18.8A2.25 2.25 0 1 1 18 15.836a2.25 2.25 0 1 1 3.38 2.966l-2.626 2.856a.998.998 0 0 1-1.507 0z"
    }
  ],
  "clipboard": [
    {
      "tag": "rect",
      "width": "8",
      "height": "4",
      "x": "8",
      "y": "2",
      "rx": "1",
      "ry": "1"
    },
    {
      "tag": "path",
      "d": "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"
    },
    {
      "tag": "path",
      "d": "M12 11h4"
    },
    {
      "tag": "path",
      "d": "M12 16h4"
    },
    {
      "tag": "path",
      "d": "M8 11h.01"
    },
    {
      "tag": "path",
      "d": "M8 16h.01"
    }
  ],
  "person": [
    {
      "tag": "circle",
      "cx": "12",
      "cy": "8",
      "r": "5"
    },
    {
      "tag": "path",
      "d": "M20 21a8 8 0 0 0-16 0"
    }
  ],
  "down": [
    {
      "tag": "path",
      "d": "m6 9 6 6 6-6"
    }
  ],
  "up": [
    {
      "tag": "path",
      "d": "m18 15-6-6-6 6"
    }
  ],
  "left": [
    {
      "tag": "path",
      "d": "m15 18-6-6 6-6"
    }
  ],
  "trash": [
    {
      "tag": "path",
      "d": "M10 11v6"
    },
    {
      "tag": "path",
      "d": "M14 11v6"
    },
    {
      "tag": "path",
      "d": "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"
    },
    {
      "tag": "path",
      "d": "M3 6h18"
    },
    {
      "tag": "path",
      "d": "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
    }
  ],
  "info": [
    {
      "tag": "circle",
      "cx": "12",
      "cy": "12",
      "r": "10"
    },
    {
      "tag": "path",
      "d": "M12 16v-4"
    },
    {
      "tag": "path",
      "d": "M12 8h.01"
    }
  ],
  "hospital": [
    {
      "tag": "path",
      "d": "M12 7v4"
    },
    {
      "tag": "path",
      "d": "M14 21v-3a2 2 0 0 0-4 0v3"
    },
    {
      "tag": "path",
      "d": "M14 9h-4"
    },
    {
      "tag": "path",
      "d": "M18 11h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h2"
    },
    {
      "tag": "path",
      "d": "M18 21V5a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16"
    }
  ],
  "checkCircle": [
    {
      "tag": "circle",
      "cx": "12",
      "cy": "12",
      "r": "10"
    },
    {
      "tag": "path",
      "d": "m9 12 2 2 4-4"
    }
  ],
  "calendarCheck": [
    {
      "tag": "path",
      "d": "M8 2v4"
    },
    {
      "tag": "path",
      "d": "M16 2v4"
    },
    {
      "tag": "rect",
      "width": "18",
      "height": "18",
      "x": "3",
      "y": "4",
      "rx": "2"
    },
    {
      "tag": "path",
      "d": "M3 10h18"
    },
    {
      "tag": "path",
      "d": "m9 16 2 2 4-4"
    }
  ],
  "filePlus": [
    {
      "tag": "path",
      "d": "M11.35 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v5.35"
    },
    {
      "tag": "path",
      "d": "M14 2v5a1 1 0 0 0 1 1h5"
    },
    {
      "tag": "path",
      "d": "M14 19h6"
    },
    {
      "tag": "path",
      "d": "M17 16v6"
    }
  ],
  "id": [
    {
      "tag": "path",
      "d": "M16 2v2"
    },
    {
      "tag": "path",
      "d": "M17.915 22a6 6 0 0 0-12 0"
    },
    {
      "tag": "path",
      "d": "M8 2v2"
    },
    {
      "tag": "circle",
      "cx": "12",
      "cy": "12",
      "r": "4"
    },
    {
      "tag": "rect",
      "x": "3",
      "y": "4",
      "width": "18",
      "height": "18",
      "rx": "2"
    }
  ],
  "save": [
    {
      "tag": "path",
      "d": "M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"
    },
    {
      "tag": "path",
      "d": "M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"
    },
    {
      "tag": "path",
      "d": "M7 3v4a1 1 0 0 0 1 1h7"
    }
  ],
  "inbox": [
    {
      "tag": "polyline",
      "points": "22 12 16 12 14 15 10 15 8 12 2 12"
    },
    {
      "tag": "path",
      "d": "M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"
    }
  ]
};
@Component({selector:'sc-icon',template:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
@for(n of shapes();track $index){@switch(n.tag){
@case('path'){<path [attr.d]="n['d']"/>}
@case('circle'){<circle [attr.cx]="n['cx']" [attr.cy]="n['cy']" [attr.r]="n['r']"/>}
@case('rect'){<rect [attr.x]="n['x']" [attr.y]="n['y']" [attr.width]="n['width']" [attr.height]="n['height']" [attr.rx]="n['rx']" [attr.ry]="n['ry']"/>}
@case('line'){<line [attr.x1]="n['x1']" [attr.x2]="n['x2']" [attr.y1]="n['y1']" [attr.y2]="n['y2']"/>}
@case('polyline'){<polyline [attr.points]="n['points']"/>}
@case('polygon'){<polygon [attr.points]="n['points']"/>}
@case('ellipse'){<ellipse [attr.cx]="n['cx']" [attr.cy]="n['cy']" [attr.rx]="n['rx']" [attr.ry]="n['ry']"/>}
}}</svg>`,styles:[':host{display:inline-flex;width:20px;height:20px;flex:none;align-items:center;justify-content:center}svg{width:100%;height:100%}']})
export class Icon {name=input.required<string>();shapes(){return icons[this.name()]??icons['heart'];}}
