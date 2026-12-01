/* Country tabs in the header. */

function buildTabs(){
  var el = document.getElementById('country-tabs');
  el.innerHTML = '';
  el.hidden = SCHEMA.order.length < 2;      // nothing to switch between
  SCHEMA.order.forEach(function(id){
    var b = document.createElement('button');
    b.textContent = SCHEMA.countries[id].label;
    b.className = id === state.country ? 'active' : '';
    b.onclick = function(){ setCountry(id); };
    el.appendChild(b);
  });
}
