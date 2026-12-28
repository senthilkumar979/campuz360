const BANDS = [
  {
    fill: '#15a2e9',
    d: 'M961 125.34A650 650 0 1 0 961 1424L961 1340.4A566.5 566.5 0 1 1 961 208.94Z',
    mask: 'campus-loader-mask-outer',
    draw: 'campus-loader-draw campus-loader-draw-outer',
    guide: 'M961 167.13A608.25 608.25 0 1 0 961 1382.21',
  },
  {
    fill: '#1180d2',
    d: 'M961 229.97A545.5 545.5 0 1 0 961 1319.37L961 1239.74A466 466 0 1 1 961 309.6Z',
    mask: 'campus-loader-mask-mid',
    draw: 'campus-loader-draw campus-loader-draw-mid',
    guide: 'M961 269.78A505.75 505.75 0 1 0 961 1279.56',
  },
  {
    fill: '#15a2e9',
    d: 'M961 331.15A444.5 444.5 0 1 0 961 1218.19L961 1134.97A361.5 361.5 0 1 1 961 414.37Z',
    mask: 'campus-loader-mask-inner',
    draw: 'campus-loader-draw campus-loader-draw-inner',
    guide: 'M961 372.75A403 403 0 1 0 961 1176.59',
  },
] as const;

export const CampusLoaderMark = () => (
  <svg
    width={168}
    height={168}
    viewBox="263 103 970 1341"
    aria-hidden
    className="campus-loader-mark"
  >
    <defs>
      {BANDS.map((band) => (
        <mask key={band.mask} id={band.mask} maskUnits="userSpaceOnUse">
          <path
            className={band.draw}
            d={band.guide}
            fill="none"
            stroke="#fff"
            strokeWidth="108"
            strokeLinecap="round"
          />
        </mask>
      ))}
    </defs>
    {BANDS.map((band) => (
      <path key={band.mask} fill={band.fill} d={band.d} mask={`url(#${band.mask})`} />
    ))}
    <g className="campus-loader-ferrule">
      <rect x="975" y="1135" width="21" height="75" rx="9" fill="#7d8ea3" />
      <rect x="1001" y="1135" width="19" height="75" rx="9" fill="#7d8ea3" />
      <rect x="975" y="1217" width="21" height="207" rx="9" fill="#7d8ea3" />
      <rect x="1001" y="1217" width="18" height="207" rx="9" fill="#7d8ea3" />
    </g>
    <g className="campus-loader-eraser">
      <rect x="1026" y="1132" width="106" height="287" rx="34" fill="#ef84b2" />
      <path
        fill="#fff8fb"
        d="M1111 1145L1075 1150L1069 1156L1070 1165L1074 1169L1091 1175L1100 1189L1107 1193L1113 1192L1119 1184L1118 1172L1113 1161L1125 1160L1112 1159L1102 1150L1095 1148Z"
      />
      <path
        fill="#fff8fb"
        d="M1110 1199L1104 1207L1104 1220L1106 1225L1112 1229L1116 1228L1122 1220L1122 1208L1120 1203L1115 1199Z"
      />
    </g>
    <g className="campus-loader-tip">
      <path
        fill="#ff99a6"
        d="M976 124L973 132L973 410L977 414L980 414L993 404L1022 388L1077 352L1208 272L1213 266L1201 256L1175 242L1024 148L993 132L982 124Z"
      />
      <path
        fill="#3a3a3a"
        d="M1130 215L1122 226L1122 230L1117 234L1116 243L1111 254L1110 262L1112 283L1120 304L1123 310L1127 312L1129 318L1135 318L1210 271L1213 267L1213 264L1210 260L1193 252L1191 249L1185 247L1181 243L1132 215Z"
      />
    </g>
  </svg>
);
