// The coast is drawn in a fixed coordinate system so its landmarks line up with the lobby.
(() => {
  const range = (n, fn) => Array.from({length:n}, (_,i)=>fn(i)).join('');
  const pine = (x,y,s,c) => `<path fill="${c}" transform="translate(${x} ${y}) scale(${s})" d="M0 -100L-14 -64L-8 -66L-22 -37L-14 -40L-30 -8L-4 -13L-4 0H4V-11L28 -7L13 -42L21 -38L8 -67L13 -64Z"/>`;
  const ridge = (x,y,n,step,h,c) => range(n,i=>pine(x+i*step,y+h(i),.24+.35*(1+Math.sin(i*47)),c));
  document.getElementById('coast').innerHTML = `
  <svg viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#7ecdcf"/><stop offset=".8" stop-color="#fff1c8"/><stop offset="1" stop-color="#ffce95"/></linearGradient>
    <linearGradient id="water" x2=".1" y2="1"><stop stop-color="#7bd5cb"/><stop offset=".5" stop-color="#178f99"/><stop offset="1" stop-color="#07536b"/></linearGradient>
    <linearGradient id="stone" x2="0" y2="1"><stop stop-color="#627b70"/><stop offset="1" stop-color="#123d4c"/></linearGradient>
    <filter id="paper"><feTurbulence baseFrequency=".49" numOctaves="3" stitchTiles="stitch"/></filter>
  </defs>
  <path fill="url(#sky)" d="M0 0H1440V540H0Z"/>
  <circle cx="615" cy="440" r="102" fill="#fff8ce"/>
  <g fill="#fff9db" opacity=".73" class="cloud">
  <path d="M-100 321Q40 313 65 284Q106 242 151 298Q215 296 222 326L394 333H-100M480 117L630 105Q691 35 747 98Q800 73 839 117ZM338 404L580 396L826 404Z"/>
  </g>
  <path fill="#83b9b2" d="M0 370L187 471L306 428L427 479L508 462L615 512L762 425L795 430L917 301L1195 431L1440 273V540H0"/>
  <path fill="#478e91" d="M0 350L79 401L147 419L282 523H0M624 532L760 484L817 482L883 426L1048 504L1440 357V540Z"/>
  <path fill="url(#water)" d="M0 528H1440V900H0Z"/>
  <g class="ripples">${range(165,i=>`<rect x="${i*347%1440}" y="${529+i*67%371}" width="${8+i*37%100}" height="${1+i%3}" rx="2" fill="#cff8df" opacity=".27"/>`)}
  ${range(26,i=>`<path stroke="#fff4bb" stroke-width="${2+i%4}" opacity=".65" d="M${551+Math.sin(i*34)*45} ${530+i*6}h${55+i*19%99}"/>`)}</g>
  <path fill="#134f59" d="M0 420L157 487L243 579L366 621H0Z"/>
  ${ridge(0,443,27,9,i=>i*5,'#134f59')}
  <path fill="#b5e4c5" d="M0 680L326 664L580 681L640 696L490 707L573 720L273 749L0 745Z"/>
  <path fill="url(#stone)" d="M0 600L210 553L346 508L447 535L478 576L536 600L552 654L597 672L577 694L390 709L320 734L0 726Z"/>
  <path fill="#d89864" d="M378 546L450 550L472 589L498 604L465 613L455 648L427 593L401 588L395 672Z M513 608L539 614L551 657L576 666L529 676Z"/>
  <path fill="#234652" d="M0 650L215 578L284 599L318 699L329 601L361 579L399 705L251 748H0Z"/>
  <path fill="#83a745" d="M0 617L262 518L351 489L450 524L485 573L537 602L483 596L369 550L278 593L201 578L0 671Z"/>
  <path fill="#f6cb72" d="M361 506Q483 531 403 539Q382 546 531 599L481 592Q339 544 392 535Q448 532 351 510Z"/>
  ${ridge(86,582,29,8,i=>-i*2.36,'#145454')}
  <g transform="translate(354 510)">
  <path fill="#fff3d2" d="M-32 0L-18 -122H18L32 0Z"/>
  <path fill="#d85536" d="M-23 -81L-20 -108H20L23 -81ZM-29 -27L-26 -55H26L29 -27Z"/>
  <path fill="#192f42" opacity=".25" d="M-32 0L-18 -122H5L-7 0Z"/>
  <path fill="#143849" d="M-25 -116H25V-124H19V-150L0 -164L-19 -150V-124H-25ZM-6 0V-19H6V0ZM-3 -62V-73H4V-62Z"/>
  <path fill="#ffcf61" d="M-14 -128V-146H14V-128Z"/>
  <path stroke="#173e44" stroke-width="3" d="M0 -159V-185"/>
  <path fill="#e25a33" d="M1 -185L38 -176L1 -170Z"/>
  </g>
  ${ridge(0,714,27,12,i=>-i*4,'#073d42')}
  <g class="boat" transform="translate(713 636)" stroke="#162f3e" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
    <path fill="none" stroke="#e9fffb" stroke-width="2.5" opacity=".6" d="M-52 10Q-70 13 -92 11M-48 15Q-62 19 -78 18M44 9Q56 12 66 10"/>
    <path fill="#9a6232" d="M-46 -4H48Q42 14 26 16H-30Q-42 12 -46 -4Z"/><path fill="none" stroke="#6e4720" stroke-width="2" d="M-40 4H42"/>
    <path fill="none" d="M0 -6V-92"/>
    <path fill="#fff2cf" d="M-30 -80Q0 -85 30 -80Q37 -52 30 -18Q0 -13 -30 -18Q-37 -52 -30 -80Z"/>
    <path fill="none" stroke-width="3" d="M-34 -82H34M-32 -16H32"/>
    <path fill="#ef8250" stroke="none" d="M-31 -58Q0 -62 31 -58V-44Q0 -48 -31 -44Z"/>
    <path fill="#ef8250" stroke-width="2.5" d="M0 -92L24 -86 0 -80Z"/></g>
  <path stroke="#184054" stroke-width="4" fill="none" stroke-linecap="round" d="M494 365q14 -4 23 8q6 -15 20 -16M544 327q10 -3 18 5q5 -11 16 -12M570 362q10 -2 15 5q3 -9 15 -10"/>
  <path fill="#082e38" d="M0 666L364 814L517 900H0M1440 604L1030 863L740 900H1440"/>
  ${ridge(0,731,29,15,i=>i*6,'#082e38')}${ridge(999,911,31,16,i=>-i*8,'#082e38')}
  ${pine(53,766,3.75,'#082e38')}${pine(156,791,2.5,'#082e38')}${pine(1375,729,3.9,'#082e38')}
  <path filter="url(#paper)" opacity=".105" d="M0 0H1440V900H0Z"/>
  </svg>`;
})();
