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
  const api={options,buildSpots,pickSpots};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.RoutePick=api;
})(typeof window!=='undefined'?window:this);
