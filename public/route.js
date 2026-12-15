// Road / ship choice for a free route (setup, or Road Building on Seafarers maps).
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
  const api={options};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.RoutePick=api;
})(typeof window!=='undefined'?window:this);
