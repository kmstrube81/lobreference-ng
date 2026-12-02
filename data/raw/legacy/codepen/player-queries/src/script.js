let globalError = false;
loading("Loading Content", "loading");

let teams;
loading("Loading Teams...", "loading");
googleJsonToObj("SELECT *", "1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY")
  .then((data) => {
    teams = data;
    loading("Loaded Teams!", "loading");
  })
  .catch((error) => {
    loading(`Error loading object: ${error}`, "loading", false, true);
  });
let players;
loading("Loading Players...", "loading");
googleJsonToObj("SELECT *", "1Ymgh8zdDIAStSANGvh2FEH2wQAcMZmVK704BFZUSOp4")
  .then((data) => {
    players = data;
    loading("Loaded Players!", "loading");
  })
  .catch((error) => {
    loading(`Error loading object: ${error}`, "loading", false, true);
  });

let seasons;
loading("Loading Seasons...", "loading");
googleJsonToObj("SELECT *", "1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4")
  .then((data) => {
    seasons = data;
    loading("Loaded Seasons!", "loading");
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

function toggleFilters(e){

   e.classList.toggle("active");
  
  let panel = e.nextElementSibling;
  
  if (panel.style.maxHeight) {
      panel.style.maxHeight = null;
    } else {
      panel.style.maxHeight = panel.scrollHeight + "px";
    }
  
}
function toggleManual(e){
  
  let checked = e.checked;
  
  if(checked){
    
    let f = document.getElementById("playerPos");
    f.disabled = true;
    f = document.getElementById("sign");
    f.disabled = true;
    f = document.getElementById("points");
    f.disabled = true;
    f = document.getElementById("week");
    f.disabled = true;
    f = document.getElementById("year");
    f.disabled = true;
    f = document.getElementById("team");
    f.disabled = true;
    f = document.getElementById("away");
    f.disabled = true;
    f = document.getElementById("home");
    f.disabled = true;
    f = document.getElementById("queryText");
    f.disabled = false;
  } else { 
    let f = document.getElementById("playerPos");
    f.disabled = false;
    f = document.getElementById("sign");
    f.disabled = false;
    f = document.getElementById("points");
    f.disabled = false;
    f = document.getElementById("week");
    f.disabled = false;
    f = document.getElementById("year");
    f.disabled = false;
    f = document.getElementById("team");
    f.disabled = false;
    f = document.getElementById("away");
    f.disabled = false;
    f = document.getElementById("home");
    f.disabled = false;
    f = document.getElementById("queryText");
    f.disabled = true;
    buildQuery();
  }
  
}
async function getResults(){
  loading("Loading Results...","loading");
  
  let e = document.getElementById("ploading");
  e.textContent = "Loading Results..."
  const id = "1i8cIG7hqDObRI22nu-6brba-uN7gntTtcwqS3_zu6io";
  e = document.getElementById("queryText");
  let query = encodeURIComponent(e.value);
  
  let finals = await googleJsonToObj("SELECT *", id, "1736505371");
  
  let results = await googleJsonToObj(query, id,0,1,"J");
  
  const table = {};
  
  for(let row of Object.values(results)){
    let id = row["ID"];
    let gameid = row["Game ID"];
    
    table[id] = {};
    table[id].name = row["Player Name"];
    table[id].pos = row["Player Position"];
    table[id].score = row["Points"];
    table[id].week = row["Week"];
    table[id].year = row["Year"];
    table[id].slot = row["Position"];
    table[id].awayTeam = row["Away Team"];
    table[id].homeTeam = row["Home Team"];
    table[id].awayScore = finals[gameid]["Away Team Score"];
    table[id].homeScore = finals[gameid]["Home Team Score"];
  }
  let teams = await googleJsonToObj(`SELECT *`, "1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY");
  buildTable(table, teams);
}
function buildTable(table, teams){
  console.log(table);
  table = Object.values(table);
  
  if(table.length){
  
    let e = document.getElementById("ploading");
    e.textContent = `${table.length} Results`

    e = document.getElementById("final-tbody");

    let html = "";
    let i = 0;
    
    for(let row of table){
      
      let team;     
      let count;
      let name = row.name;
      count = table.reduce(function(count, obj) {
        if (obj["name"] === name) {
          count++;
        }
        return count;
      }, 0);
      
      if(row.slot.indexOf('away') > -1)
        team = teams[row.awayTeam]["Abbreviation"]
      else
        team = teams[row.homeTeam]["Abbreviation"]
      
      if(i%2){
        html += "<tr class='alt'>"
      } else {
        html += "<tr>"
      }
      
      html += `<td class='name'>${name}, <span class='slot'>${row.pos}, ${team}</span></td>`;
      
      html += `<td class='score'>${row.score}</td>`;
      
      html += `<td class='week'>Week ${row.week} ${row.year}</td>`;
    html += `<td class='game'><table class="scorebug"><tr><td class="team-logo"><img class="logo" src="${
        teams[row.awayTeam]["Logo"]
      }" alt="Away Team Logo" /></td><td class="team-info"><span class="teamname" long="${row.awayTeam}" short="${teams[row.awayTeam]["Abbreviation"]}">${row.awayTeam}</span></td><td class="team-scores away-score">${row.awayScore}</td></tr><tr><td class="team-logo"><img class="logo" src="${
        teams[row.homeTeam]["Logo"]
      }" alt="Home Team Logo" /></td><td class="team-info"><span class="teamname" long="${row.homeTeam}" short="${teams[row.homeTeam]["Abbreviation"]}">${row.homeTeam}</span></td><td class="team-scores home-score">${row.homeScore}</td></tr></table></td>`;
      
      html += `<td class="score">${count}</td>`
      
      html += "</tr>";
      i++;
    }
    e.innerHTML = html;

    e = document.getElementById("results");
    
    loading("Done!","loading",false);

    e.classList.remove("hidden");
  } else {
     let e = document.getElementById("ploading");
    e.textContent = `No Results...`;
    
    e = document.getElementById("results");

    e.classList.add("hidden");
  }
}
function buildQuery(){
  
  let flag = false;
                     //-1 = pos
  let playerPos = 0; //0 = Any
                     //1 = player  
  let player,pos,sign,points;
  
  let e = document.getElementById("playerPos");
  switch(e.value){
    case "ANY":
      playerPos = 0;
      break;
    case "QB":
    case "RB":
    case "WR":
    case "TE":
    case "DST":
    case "K":
      playerPos = -1;
      pos = `AND I = "${e.value}" `;
      break;
    case "FLEX":
      playerPos = -1;
      pos = `AND (I = "RB" OR I = "WR" OR I = "TE") `;
      break;
    default:
      playerPos = 1;
      player = `AND G = "${e.value}" `;
  }
  
  e = document.getElementById("sign");
  sign = e.value;
  
  e = document.getElementById("points");
  points = e.value;
  
  let query = `SELECT * WHERE H ${sign} ${points} `;
  
  if(playerPos > 0)
    query += player;
  else if(playerPos < 0)
    query += pos;
  
  let week,year,team,awayHome = "";
  
  if(document.getElementById("weekBox").checked){
    let value = document.getElementById("week").value;
    if(value < 1){
      value = 1;
      document.getElementById("week").value = 1;
    }
    else if(value > 14){
      value = 14;
      document.getElementById("week").value = 14;
      
    }
    week = `AND B = ${value} `;
    
    
  }
  if(document.getElementById("yearBox").checked){
    let value = document.getElementById("year").value;
    year = `AND C = ${value} `
  }
  if(document.getElementById("teamBox").checked){
    let value = document.getElementById("team").value;
    team = `AND ((D = "${value}" AND F contains "away") OR (E = "${value}" AND F contains "home")) `
  }
  if(document.getElementById("away").checked){
    awayHome = `AND F contains "away" `;
  }
  if(document.getElementById("home").checked){
    awayHome = `AND F contains "home" `;
  }
  
  if(week)
  query += week;
  if(year)
  query += year;
  if(team)
  query += team;
  if(awayHome)
  query += awayHome;
  
  e = document.getElementById("queryText");
  e.value = query;
}
function handleRadio(e){
  let f;
  let g;
  if(e.id == "away")
    f = document.getElementById("home");
  else
    f = document.getElementById("away");
  g = document.getElementById("awayHome");
  
  if(e.value == "1"){
    e.checked = false;
    g.checked = true;
    e.value = 0;
    f.value = 0;
  } else {
    e.value = 1;
    f.value = 0;
    g.value = 0;
  }
  buildQuery();
}
function onResize() {
  // Your code to handle screen width change goes here
  
 if(window.innerWidth > 720){
   setShortHeaders();
 } else {
   setLongHeaders();
 }
}

function setShortHeaders(){
  var table = document.getElementById("playerTable");
  
    var tbody = table.querySelector('tbody');
    tbody.querySelectorAll('td').forEach(td => {
      if(td.className == "game"){
        td.querySelectorAll('.teamname').forEach(span => {
          
          let text = span.getAttribute("long");
          span.textContent = text;
        }); 
      }
    });
}

function setLongHeaders(){
  var table = document.getElementById("playerTable");
  
    var tbody = table.querySelector('tbody');
    tbody.querySelectorAll('td').forEach(td => {
      if(td.className == "game"){
        td.querySelectorAll('.teamname').forEach(span => {
          
          let text = span.getAttribute("short");
          span.textContent = text;
        }); 
      }
    });
}
async function googleJsonToObj(query, id, gid = 0, headers = 1, label = "A"){
  
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&gid=${gid}&tq=${query}&headers=${headers}`;

  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  let labels = new Array();
  let obj = {};
  let i = 0;
  let labelNum = 0;
  for(let col of json.table.cols){
    let flag = col.label ? true : false;
    if(flag){
      labels[i] = col.label;
      if(col.id == label)
        labelNum = i;
    }
    i++;
  }
  
  for (let row of json.table.rows){
    
    let i = 0;
    let key = row.c[labelNum].v ? row.c[labelNum].v : row.c[labelNum].f;
    obj[key] = {};
    for(let l of labels){
      if(!row.c[i]){
        i++;
        continue;
      } else { 
        if(row.c[i].v)
          obj[key][l] = row.c[i].v;
        else if(row.c[i].f)
          obj[key][l] = row.c[i].f;
        i++;
      }
    }
  }
  return obj;
}
async function googleJsonToObjStats(query, id, gid = 0){
  
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&gid=${gid}&tq=${query}&headers=0`;

  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  let obj = {};
 
  for (let row of json.table.rows){
    
    let key = row.c[0].v ? row.c[0].v : row.c[0].f;
    let value = row.c[1].v ? row.c[1].v : row.c[1].f;
    obj[key] = value;
  }
  return obj;
}
function sortObject(obj) {
 const sortedKeys = Object.keys(obj).sort();
  const sortedObj = {};

  sortedKeys.forEach(key => {
    sortedObj[key] = obj[key];
  });

  return sortedObj;   

}
function addOption(selectElement, text, value) {
  var option = document.createElement('option');
  option.text = text;
  option.value = value;
  selectElement.append(option);
}
async function go(){
  
 while(!players || !teams || !seasons)
  await new Promise(resolve => setTimeout(resolve, 100));
  
  players = sortObject(players);
  let e = document.getElementById("playerPos");
  for(let player of Object.values(players)){
    addOption(e, player["Name"], player["Name"]);
  }
  e = document.getElementById("year");
  for(let season of Object.values(seasons)){
    addOption(e, season["Year"], season["Year"]);
  }
  e = document.getElementById("team");
  for(let team of Object.values(teams)){
    addOption(e,team["Name"],team["Name"]);
  }
  loading("Done!","loading",false);
  onResize();
}
window.addEventListener('resize', onResize);
go();