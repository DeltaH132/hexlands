// The island is a seven-hex diorama. Each tile's origin is its top centre.
(() => {
  const coast = document.getElementById('coast');
  const repeat = (n, draw) => Array.from({length:n}, (_,i)=>draw(i)).join('');
  const use = (id,x,y,s=1) => `<use href="#home-${id}" transform="translate(${x} ${y}) scale(${s})"/>`;
  const tile = (x,y,top,art) => `
    <g transform="translate(${x} ${y})">
      <path fill="#ae774f" d="M-108 -39H108V70L0 109 -108 70Z"/>
      <path fill="#764d40" d="M0 78L108 39V70L0 109Z"/>
      <path fill="#fad481" d="M-108 29H108V48L0 87 -108 48Z"/>
      <path fill="${top}" stroke="#fff6b6" stroke-opacity=".55" stroke-width="2" d="M0 -78L108 -39V39L0 78 -108 39V-39Z"/>
      ${art}
    </g>`;
  const ridge = (base,fill) => `<path fill="${fill}" d="M-120 ${base}
    ${repeat(20,i=>`l48 -${35+Math.round(29*Math.sin(i*7))} 48 ${35+Math.round(29*Math.sin(i*7))}`)}v100H-120Z"/>`;

  coast.innerHTML = `<svg viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="home-sky" x2="0" y2="1"><stop stop-color="#91dbdf"/><stop offset="1" stop-color="#ffedc0"/></linearGradient>
      <linearGradient id="home-sea" x2="0" y2="1"><stop stop-color="#7edbd2"/><stop offset=".55" stop-color="#239fa7"/><stop offset="1" stop-color="#08617a"/></linearGradient>
      <g id="home-cloud" fill="#fffdef">
        <path d="M-90 0Q-85 -20 -53 -18C-50 -53 -10 -61 8 -29Q40 -40 52 -13Q82 -16 92 0Z"/>
        <path d="M-60 8H63L32 12H-72Z"/>
      </g>
      <g id="home-pine">
        <ellipse cx="11" rx="25" ry="7" fill="#124b49" opacity=".3"/>
        <path fill="#70452c" d="M-4 0V-24H4V0Z"/>
        <path fill="#207253" d="M0 -84L-17 -48H-10L-24 -29H-16L-30 -10L0 -4 30 -10 16 -29H24L10 -48H17Z"/>
        <path fill="#104c47" d="M0 -84V-4L30 -10 16 -29H24L10 -48H17Z"/>
        <path fill="#70b761" d="M0 -84L-17 -48 -6 -51Z"/>
      </g>
      <g id="home-peak">
        <path fill="#84959e" d="M-77 -7L0 -125 78 -7 13 9Z"/>
        <path fill="#445878" d="M0 -125L13 9 78 -7Z"/>
        <path fill="#5f738a" d="M-55 0L-18 -64 -7 -48 13 9Z"/>
        <path fill="#fffbee" d="M-35 -71L0 -125 33 -75 13 -82 6 -65 -9 -85 -23 -74 -25 -83Z"/>
      </g>
      <g id="home-sheep">
        <ellipse rx="25" ry="6" fill="#55873f"/>
        <path stroke="#433e39" stroke-width="5" d="M-12 0V-14M9 0V-14"/>
        <path fill="#fffcdf" d="M-17 -8Q-33 -20 -19 -26Q-16 -37 -6 -32Q5 -42 12 -31Q27 -30 20 -14Q18 -3 7 -6Q-5 0 -17 -8"/>
        <path fill="#37474a" d="M10 -22Q19 -31 31 -23L25 -19Q30 -5 19 -6Q11 -6 12 -18L5 -21Z"/>
        <circle cx="21" cy="-18" r="2" fill="white"/>
      </g>
      <g id="home-tower">
        <path fill="#ffefc3" d="M-23 0V-78H23V0L0 6Z"/>
        <path fill="#bc8263" d="M5 5V-78H23V0Z"/>
        <path fill="#935746" d="M-23 -66L23 -60V-78H-23Z"/>
        <path fill="#e25332" d="M-33 -72L0 -137 33 -72 0 -66Z"/>
        <path fill="#9d3434" d="M0 -137V-66L33 -72Z"/>
        <path stroke="#ffab52" stroke-width="4" d="M-32 -72L0 -66 33 -72"/>
        <path fill="#273f52" d="M-12 -30V-47Q-7 -57 -2 -47V-30Z"/>
        <path stroke="#daaa7e" stroke-width="4" d="M-23 -17H-10M-5 -12H5"/>
      </g>
      <g id="home-wheat">
        <path stroke="#96512c" stroke-width="3" d="M0 0V-31"/>
        <path fill="#fff18a" d="M0 -18Q-10 -30 0 -41Q10 -30 0 -18M0 -10Q-13 -12 -12 -26Q0 -22 0 -10Q0 -22 12 -26Q13 -12 0 -10"/>
      </g>
    </defs>
    <path fill="url(#home-sky)" d="M0 0H1440V510H0Z"/>
    <circle fill="#fff9cb" cx="580" cy="381" r="75"/>
    <g class="home-far" opacity=".7">${use('cloud',72,235,1.2)}${use('cloud',682,160,.8)}${use('cloud',1120,278,1.6)}</g>
    <g class="home-near" opacity=".86">${use('cloud',178,355,.68)}${use('cloud',696,369,.5)}${use('cloud',1360,360)}</g>
    ${ridge(471,'#a5c8b5')}${ridge(505,'#639f94')}
    <path fill="url(#home-sea)" d="M0 493H1440V900H0Z"/>
    <g class="home-glint" stroke="#defff2" stroke-linecap="round" stroke-width="4" opacity=".55">
      ${repeat(82,i=>`<path d="M${i*283%1440} ${499+i*71%396}h${10+i*17%48}"/>`)}
    </g>
    <g transform="translate(396 603)">
      <path fill="#096378" opacity=".65" stroke="#befff0" stroke-width="8" d="M-332 -8L-222 -47V-126L-108 -168 0 -129 108 -168 222 -126V-47L332 -8V80L222 120V197L108 239 0 200 -108 239 -222 197V120L-332 80Z"/>
      ${tile(-108,-117,'#85977d',use('peak',-39,7,.85)+use('peak',18,18,1.19)+use('peak',-44,38,.56))}
      ${tile(108,-117,'#eba45b',`
        <path fill="#bf5033" d="M-76 20L-48 -63 7 -77 45 -56 76 20 14 43Z"/>
        <path fill="#893739" d="M-3 -43L45 -56 76 20 14 43Z"/>
        <path fill="#ff9960" d="M-48 -63L7 -77 45 -56 -3 -43Z"/>
        <path fill="none" stroke="#f78142" stroke-width="9" d="M-59 -27L2 -8 58 -25M-68 1L9 22 69 2"/>`)}
      ${tile(-216,0,'#68af56',[-59,0,48,-30,77,-76,18].map((x,i)=>use('pine',x,-32+i*13,.8+i%3*.25)).join(''))}
      ${tile(216,0,'#f6ca70',`
        <path fill="#df9145" d="M-97 6Q-35 -64 0 -42L95 14Q46 4 6 21Z"/>
        <path fill="#fff1a3" d="M-97 6Q-35 -64 0 -42Q-30 -44 -32 7Z"/>
        <path fill="#edab4b" d="M-78 28Q16 -20 72 30Q5 20 -7 48Z"/>
        <path fill="#fff1a3" d="M-78 28Q-29 4 0 13L-7 48Z"/>`)}
      ${tile(0,0,'#86bd4f',`
        <path fill="#62843c" d="M-115 9L-81 -96 67 -108 116 7 0 53Z"/>
        <path fill="#3c6945" d="M67 -108L116 7 0 53 48 -72Z"/>
        <path fill="#b5d95e" d="M-115 9L-81 -96 -8 -87 -63 13Z"/>
        <path fill="#ffe5a0" d="M-15 -66Q-64 -19 -15 0T-24 65L17 71Q74 17 7 -9T8 -62Z"/>
        <path fill="#f6cf92" d="M-65 -81V-153H65V-81L0 -61Z"/>
        ${use('tower',0,-112,1.08)}
        <path stroke="#674645" stroke-width="4" d="M0 -258V-299"/>
        <path class="home-flag" fill="#c43b2d" d="M2 -298Q20 -308 42 -295L73 -296 52 -284 66 -272Q38 -266 2 -276Z"/>
        <path fill="#ffedbe" d="M-68 -125H-42V-139H-24V-125H-10V-139H10V-125H24V-139H42V-125H68V-65L0 -48 -68 -65Z"/>
        <path fill="#a66c57" d="M-65 -114H65V-107H-65Z"/>
        <path fill="#573c39" stroke="#d49c62" stroke-width="6" d="M-19 -53V-78Q0 -108 19 -78V-53L0 -48Z"/>
        ${use('tower',-61,-65,.88)}${use('tower',61,-65,.88)}
        ${use('pine',-91,5,.6)}${use('pine',82,14,.74)}${use('pine',103,13,.5)}`)}
      ${tile(-108,117,'#a9cf56',use('sheep',-52,5,.89)+use('sheep',31,-12,.74)+use('sheep',16,40,1.13))}
      ${tile(108,117,'#edaf32',repeat(5,i=>`<path fill="#cf802c" d="M${-97+i*34} ${5+i*12}l40 -45 17 6 -40 45Z"/>`)+
        repeat(15,i=>use('wheat',-86+i%5*34+Math.floor(i/5)*14,12+i%5*12-Math.floor(i/5)*21,.82)))}
    </g>
  </svg>`;
  const pause = () => coast.classList.toggle('paused',document.hidden);
  document.addEventListener('visibilitychange',pause);
  pause();
})();
