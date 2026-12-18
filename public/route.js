// Road / ship choice for a free route (setup, or the Road Crew progress card on Tides & Sails maps).
// Both kinds of legal edge are offered at once; an edge that takes either uses the toggle.
(function(root){
  function options(V,me,E){
    const pl=V.players[me];
    const roads=pl.pieces.road>0?E.legalRoads(V,me):[];
    const ships=V.sea&&pl.pieces.ship>0?E.legalShips(V,me):[];
    const shipSet=new Set(ships),roadSet=new Set(roads);
    return {roads,ships,edges:[...new Set([...roads,...ships])],
      both:roads.length>0&&ships.length>0,
      // ship: true / false for an edge, from what it can take and the toggle.
      isShip:(e,preferShip)=>shipSet.has(e)&&(!roadSet.has(e)||!!preferShip)};
  }
  // Keep every action on shared corners and coastlines for the confirmation dialog.
  function buildSpots(V,me,E,rows,filter){
    const spots=new Map();
    for(const r of rows){
      if(!r.ready||filter&&filter!==r.label)continue;
      if(r.key&&r.key!=='dev'||r.order){
        const add=(id,action)=>{
          if(!spots.has(id))spots.set(id,[]);
          spots.get(id).push({...r,action});
        };
        if(r.order){
          for(const c of V.ck.choices)if(!c.card&&c.label===r.order)
            add('v'+c.target,{type:'cities',id:c.id,seq:V.seq});
        }else if(r.key==='road'||r.key==='ship'){
          const ship=r.key==='ship';
          for(const e of ship?E.legalShips(V,me):E.legalRoads(V,me))add('e'+e,{type:'buildRoad',ship,e});
        }else{
          const city=r.key==='city';
          for(const v of city?E.legalCities(V,me):E.legalSettlements(V,me,false))
            add('v'+v,{type:city?'buildCity':'buildSettlement',v});
        }
      }
    }
    return spots;
  }
  // Use the same preview keys as the build menu, including on the TV's public view.
  function pickSpots(V,T,ships=[]){
    const picks=new Map();
    const city=T.kind==='buildCity'||(T.kind==='setupSettlement'&&V.ck&&
      (V.setup.step??Object.keys(V.buildings).length)>=V.players.length);
    for(const v of T.v)picks.set('v'+v,[{key:T.kind==='cities'?'target':city?'city':'settlement'}]);
    for(const e of T.e)picks.set('e'+e,[{key:ships.includes(e)?'ship':'road'}]);
    return picks;
  }
  // Compare legal targets in CSS pixels, even when the SVG is tilted and zoomed.
  // Trim road ends so the corner itself belongs to the adjacent building.
  function touchSpot(board,spots,m,x,y,opening=false){
    if(!m)return;
    const scale=Math.hypot(m.a,m.c);
    const lift=Math.sqrt(Math.max(0,scale*scale-m.b*m.b-m.d*m.d));
    const project=(p,h)=>({x:m.a*p.x+m.c*p.y+m.e,y:m.b*p.x+m.d*p.y+m.f-lift*h});
    let best=23,hit;
    for(const {id,i,key} of spots){
      const edge=id[0]==='e';
      const height=opening ? .018 : edge ? (key==='ship' ? .22 : .18) : key==='city' ? .32 : .21;
      const [a,b]=edge?board.edges[i].v.map(k=>project(board.vertices[k],height)):
        [project(board.vertices[i],height)];
      let px=a.x,py=a.y;
      if(edge){
        const dx=b.x-a.x,dy=b.y-a.y;
        const t=Math.max(.22,Math.min(.78,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));
        px+=t*dx;py+=t*dy;
      }
      const distance=Math.hypot(px-x,py-y);
      if(distance<best){
        best=distance;
        hit={id,x:edge?(a.x+b.x)/2:a.x,y:edge?(a.y+b.y)/2:a.y};
      }
    }
    return hit;
  }
  const api={options,buildSpots,pickSpots,touchSpot};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.RoutePick=api;
})(typeof window!=='undefined'?window:this);
