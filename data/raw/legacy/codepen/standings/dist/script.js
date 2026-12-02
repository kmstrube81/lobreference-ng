let globalError = false;
loading("Loading Content", "loading");

let teams;
loading("Loading Teams...", "loading");
googleJsonToObj("SELECT *", "1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY")
  .then((data) => {
    teams = data;
    for(let team of Object.values(teams)){
      teams[team["Short Code"]] = team;
    } 
    loading("Loaded Teams!", "loading");
  })
  .catch((error) => {
    loading(`Error loading object: ${error}`, "loading", false, true);
  });

let seasons;
let standings;
var globalYear;
loading("Loading Seasons...", "loading");
googleJsonToObj("SELECT *", "1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4")
  .then((data) => {
    seasons = data;
    loading("Loaded Seasons!", "loading");
  
  globalYear = getMaxIndex(seasons);
  
  loading("Loading Standings...", "loading");
  googleJsonToObjStats("SELECT A,B", seasons[globalYear]["ID"],seasons[globalYear]["Standings GID"])
  .then((properties) => {
   standings = properties;
   loading("Loaded Standings!", "loading");
  })
  .catch((error) => {
    loading(`Error loading object: ${error}`, "loading", false, true);
  });
  
  })
  .catch((error) => {
    loading(`Error loading object: ${error}`, "loading", false, true);
  });

function loading(msg, elementId, status = true, error = false) {
  if (globalError) return;

  const e = document.getElementById(elementId);
  const f = e.querySelector(".loadMsg");
  const g = e.querySelector(".loader");
  if (status) {
    e.classList.remove("hidden");
    f.textContent = msg;
  } else {
    if (error) {
      f.textContent = msg;
      g.className = "failed-loader";
      globalError = true;
    } else {
      f.textContent = msg;
      e.classList.add("hidden");
    }
  }
}
async function buildTables(properties){
  
  if(parseInt(properties["numgames"]) * parseInt(properties["numteams"]) == parseInt(properties["divawins"]) + parseInt(properties["divalosses"]) + parseInt(properties["divbwins"]) + parseInt(properties["divblosses"]))
    properties["complete"] = true;
  else
    properties["complete"] = false;
  
  let tableArr = new Array();
  let divaArr = new Array()
  let divbArr = new Array();
  let divaflag = false;
  let divbflag = false;
  let i = 0;
  let short;
  let logo;
  let name = properties["rank" + (i+1) + "team"];
  
  while(name){
    short = teams[name]["Short Code"];
    logo = teams[name]["Logo"];
    tableArr[i] = [i+1, logo, name, short, properties["team"+short+"wins"]+"-"+properties["team"+short+"losses"], properties["team"+short+"pointsfor"],properties["team"+short+"pointsagainst"],properties["team"+short+"divwins"]+"-"+properties["team"+short+"divlosses"],properties["team"+short+"homewins"]+"-"+properties["team"+short+"homelosses"],properties["team"+short+"awaywins"]+"-"+properties["team"+short+"awaylosses"],teams[name]["Abbreviation"]]
    i++;
    name = properties["rank" + (i+1) + "team"];
  }
  
  i=0;
  name = properties["divarank" + (i+1) + "team"];

  while(name){
    divaflag = true;
    short = teams[name]["Short Code"];
    logo = teams[name]["Logo"];
    divaArr[i] = [i+1, logo, name, short, properties["team"+short+"wins"]+"-"+properties["team"+short+"losses"], properties["team"+short+"divwins"]+"-"+properties["team"+short+"divlosses"],properties["team"+short+"pointsfor"],properties["team"+short+"pointsagainst"],teams[name]["Abbreviation"]];
    i++;
    name = properties["divarank" + (i+1) + "team"];
  }

  i = 0;

  name = properties["divbrank" + (i+1) + "team"];

  while(name){
    divbflag = true;
    short = teams[name]["Short Code"];
    logo = teams[name]["Logo"];
    divbArr[i] = [i+1, logo, name, short, properties["team"+short+"wins"]+"-"+properties["team"+short+"losses"], properties["team"+short+"divwins"]+"-"+properties["team"+short+"divlosses"],properties["team"+short+"pointsfor"],properties["team"+short+"pointsagainst"],teams[name]["Abbreviation"]];
    i++;
    name = properties["divbrank" + (i+1) + "team"];
  }
  
  var table = "";
  for(var n = 0; n < tableArr.length; n++){
    if(n%2 == 0)
      table += "<tr>";
    else
      table += '<tr class="alt">';
    table += '<td class="rank">'+tableArr[n][0]+'</td>';
    table += '<td class="name"><span><img class="logo" src="'+tableArr[n][1]+'" />'+tableArr[n][2]+'<span class="short">&nbsp;'+tableArr[n][10]+'</span></span></td>';
    table += '<td class="frecord">'+tableArr[n][4]+'</td>';
    table += '<td class="fpf">'+tableArr[n][5]+'</td>';
    table += '<td class="fpa">'+tableArr[n][6]+'</td>';
    table += '<td class="fdrecord">'+tableArr[n][7]+'</td>';
    table += '<td class="fhrecord">'+tableArr[n][8]+'</td>';
    table += '<td class="farecord">'+tableArr[n][9]+'</td>';
    table += '</tr>';
  }
  var e = document.getElementById("final-tbody");
  e.innerHTML = table;

  table = "";
  for(n = 0; n < divaArr.length; n++){
    if(n%2 == 0)
      table += "<tr>";
    else
      table += '<tr class="alt">';
    table += '<td class="rank">'+divaArr[n][0]+'</td>';
    table += '<td class="name"><span><img class="logo" src="'+divaArr[n][1]+'" />'+divaArr[n][2]+'<span class="short">&nbsp;'+divaArr[n][8]+'</span></span></td>';
    table += '<td class="record">'+divaArr[n][4]+'</td>';
    table += '<td class="drecord">'+divaArr[n][5]+'</td>';
    table += '<td class="pf">'+divaArr[n][6]+'</td>';
    table += '<td class="pa">'+divaArr[n][7]+'</td>';            
  }
  e = document.getElementById("diva-tbody");
  e.innerHTML = table;
  var f = document.getElementById("loading");
  var g = document.getElementById("diva");
  g.classList.add("hidden");
  
  f.classList.add("hidden");

  var tb = e.closest('table');
  
  var thead = tb.querySelector('thead');          
  if(!properties["divaname"]){
    Array.from(thead.querySelectorAll('th'))[0].innerHTML = "Division";
  } else {
    Array.from(thead.querySelectorAll('th'))[0].innerHTML = properties["divaname"] + " Division";
  }


  if(divaflag){
    g.classList.remove("hidden");
  } else {
    g.setAttribute("flag",1);
  }
  table = "";
  for(n = 0; n < divbArr.length; n++){
    if(n%2 == 0)
      table += "<tr>";
    else
      table += '<tr class="alt">';
    table += '<td class="rank">'+divbArr[n][0]+'</td>';
    table += '<td class="name"><span ><img class="logo" src="'+divbArr[n][1]+'" />'+divbArr[n][2]+'<span class="short">&nbsp;'+divbArr[n][8]+'</span></span></td>';
    table += '<td class="record">'+divbArr[n][4]+'</td>';
    table += '<td class="drecord">'+divbArr[n][5]+'</td>';
    table += '<td class="pf">'+divbArr[n][6]+'</td>';
    table += '<td class="pa">'+divbArr[n][7]+'</td>';            
  }
  e = document.getElementById("divb-tbody");
  e.innerHTML = table;
  g = document.getElementById("divb");
  g.classList.add("hidden");

  tb = e.closest('table');

  thead = tb.querySelector('thead'); 


  if(!properties["divbname"]){
    Array.from(thead.querySelectorAll('th'))[0].innerHTML = "Division";
  } else {
    Array.from(thead.querySelectorAll('th'))[0].innerHTML = properties["divbname"] + " Division";
  }

  if(divbflag){
    g.classList.remove("hidden");
  } else {
    g.setAttribute("flag",1);
  }
  let overview = document.getElementById("overview");
  overview.classList.remove("hidden");
  
  if(properties["complete"]){
    g = document.getElementById("left-a");
    g.innerHTML = "Division Standings";
    g = document.getElementById("right-a");
    g.innerHTML = "Final Standings";
  }
}
async function getShortCodes(){
  const id = '1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY';
  const url = 'https://docs.google.com/spreadsheets/d/' + id + '/gviz/tq?tqx=out:json&tq';
  
  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  const teams = {};
  
  for (const row of json.table.rows){
    let long = row.c[0].v;
    let short = row.c[3].v;
    let logo = row.c[8].v;
    if(!teams[long]){
      teams[long] = {"short":short,
                    "logo": logo};
    }
  }
  return teams;
}

function toggleTable(e){
 
  f = document.getElementById("diva");
  g = document.getElementById("divb");
  h = document.getElementById("final");
  
  if(e.parentElement.id == "reg"){
    e.parentElement.className = "left-option-active";
    document.getElementById("fin").className = "right-option";
    
    h.classList.add("hidden");
    
    if(!f.getAttribute("flag")){
      f.classList.remove("hidden");
    }
    if(!g.getAttribute("flag")){
      g.classList.remove("hidden");
    }
    
  } else if(e.parentElement.id == "fin"){
    e.parentElement.className = "right-option-active";
    document.getElementById("reg").className = "left-option";
    
    f.classList.add("hidden");
    g.classList.add("hidden");
    h.classList.remove("hidden");
  }
}

window.addEventListener('resize', onResize);

onResize();

function onResize() {
  // Your code to handle screen width change goes here
   if(window.innerWidth < 850){
   setShortHeaders();
 } else {
   setLongHeaders();
 }
 //  drawFooter();
}
function setShortHeaders(){
  
   var tables = document.getElementsByClassName("playerTable");
   
  var table;
  for(var i = 0; i < tables.length;i++) {
  table = tables[i];
 
  var thead = table.querySelector('thead');
  
  thead.querySelectorAll('th').forEach(th => {
    if(th.innerHTML.indexOf('Points For') > -1){
      th.innerHTML = 'PF';
    } else if(th.innerHTML.indexOf('Points Against') > -1){
      th.innerHTML = 'PA';
    }
  });
  }
}

function setLongHeaders(){
  var tables = document.getElementsByClassName("playerTable");
  var table;
  for(var i = 0; i < tables.length;i++) {
  table = tables[i];
  var thead = table.querySelector('thead');
  
  thead.querySelectorAll('th').forEach(th => {
    
    if(th.innerHTML.indexOf('PF') > -1){
      th.innerHTML = 'Points For';
    } else if(th.innerHTML.indexOf('PA') > -1){
      th.innerHTML = 'Points Against';
    }
  });
  }
}
function updateHeadline(year) {
  const e = document.getElementById("headline");
  e.innerHTML = year;

  /*const f = document.getElementsByClassName("tab");

  for (let a of f) {
    a.href += `/${year}`;
  } */
}
async function googleJsonToObj(query, id, gid = 0, headers = 1, label = "A") {
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&gid=${gid}&tq=${query}&headers=${headers}`;

  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);

  let labels = new Array();
  let obj = {};
  let i = 0;
  let labelNum = 0;
  for (let col of json.table.cols) {
    let flag = col.label ? true : false;
    if (flag) {
      labels[i] = col.label;
      if (col.id == label) labelNum = i;
    }
    i++;
  }

  for (let row of json.table.rows) {
    let i = 0;
    let key = row.c[labelNum].v ? row.c[labelNum].v : row.c[labelNum].f;
    obj[key] = {};
    for (let l of labels) {
      if (!row.c[i]) {
        i++;
        continue;
      } else {
        if (row.c[i].v) obj[key][l] = row.c[i].v;
        else if (row.c[i].f) obj[key][l] = row.c[i].f;
        i++;
      }
    }
  }
  return obj;
}
async function googleJsonToObjStats(query, id, gid = 0) {
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&gid=${gid}&tq=${query}&headers=0`;

  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);

  let obj = {};

  for (let row of json.table.rows) {
    let key = row.c[0].v ? row.c[0].v : row.c[0].f;
    let value = row.c[1].v ? row.c[1].v : row.c[1].f;
    obj[key] = value;
  }
  return obj;
}
function getMaxIndex(obj) {
  const keys = Object.keys(obj);
  let maxIndex = -1;

  for (const key of keys) {
    const numericKey = parseInt(key, 10); // Convert key to a number
    if (!isNaN(numericKey) && numericKey > maxIndex) {
      maxIndex = numericKey;
    }
  }

  return maxIndex;
}
function addOption(selectElement, text, value) {
  var option = document.createElement('option');
  option.text = text;
  option.value = value;
  
  selectElement.append(option);
  selectElement.selectedIndex = selectElement.options.length - 1;
}
async function handleYearSelector(){
 
  let f = document.getElementById("yearSelector");
  
  let year = f.value;
  
  globalYear = year;
  
  let final = document.getElementById("final-tbody");
  final.innerHTML = "";
  
  let left = document.getElementById("diva-tbody");
  left.innerHTML = "";
  
  let right = document.getElementById("divb-tbody");
  right.innerHTML = "";
  
  let overview = document.getElementById("overview");
  overview.classList.add("hidden");
  
  loading("Loading Standings...", "loading");        
  try {
    standings = await googleJsonToObjStats("SELECT A,B", seasons[globalYear]["ID"],seasons[globalYear]["Standings GID"]);
    loading("Loaded Standings!", "loading");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  let e = document.getElementById("left-a");
  
  toggleTable(e);
  
  updateHeadline(year);
  
  buildTables(standings);
}
async function go(){
  
while( !teams || !seasons || !standings){
  await new Promise(resolve => setTimeout(resolve, 100));
}
  
  let year = globalYear;
  let week = 1;
  
  let yearSelector = document.getElementById('yearSelector');
  let lastYear;
  let i = 0;
  let yearIndex;
  
  for(let yearT of Object.values(seasons)){
    addOption(yearSelector,yearT["Year"],yearT["Year"]);
    
    if(yearT["Year"] == year)
      yearIndex = i;
    i++;
  }
 yearSelector.selectedIndex = yearIndex;

  updateHeadline(year);

  buildTables(standings);
}
go();