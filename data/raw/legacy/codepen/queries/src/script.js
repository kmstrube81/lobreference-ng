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
    
    let f = document.getElementById("teamA");
    f.disabled = true;
    f = document.getElementById("teamB");
    f.disabled = true;
    f = document.getElementById("movSign");
    f.disabled = true;
    f = document.getElementById("mov");
    f.disabled = true;
    f = document.getElementById("week");
    f.disabled = true;
    f = document.getElementById("year");
    f.disabled = true;
    f = document.getElementById("scoreSign");
    f.disabled = true;
    f = document.getElementById("score");
    f.disabled = true;
    f = document.getElementById("comSign");
    f.disabled = true;
    f = document.getElementById("commie");
    f.disabled = true;
    f = document.getElementById("queryText");
    f.disabled = false;
  } else { 
    let f = document.getElementById("teamA");
    f.disabled = false;
    f = document.getElementById("teamB");
    f.disabled = false;
    f = document.getElementById("movSign");
    f.disabled = false;
    f = document.getElementById("mov");
    f.disabled = false;
    f = document.getElementById("week");
    f.disabled = false;
    f = document.getElementById("year");
    f.disabled = false;
    f = document.getElementById("scoreSign");
    f.disabled = false;
    f = document.getElementById("score");
    f.disabled = false;
    f = document.getElementById("comSign");
    f.disabled = false;
    f = document.getElementById("commie");
    f.disabled = false;
    f = document.getElementById("queryText");
    f.disabled = true;
    buildQuery();
  }
  
}
async function getResults(){
  loading("Loading Results...","loading");
  const id = "1i8cIG7hqDObRI22nu-6brba-uN7gntTtcwqS3_zu6io";
  let e = document.getElementById("queryText");
  let queryRaw = encodeURIComponent(e.value);
  let query = "SELECT *";
  
  let i = 0;
  
  let mods = {};
  
  
  
  for(let component of queryRaw.split('!')){
    component = decodeURIComponent(component);
    if(i == 0){
      query = component.trim();
      i++;
      continue;
    }
    
    let sign = '<';
    let subcomponents = component.split(sign);
    let length = subcomponents.length;
    
    if(length == 2){
      let mod = subcomponents[0].trim();
      let value = subcomponents[1].trim();
      mods[mod] = {"sign": sign, "value":value};
    }
    sign = '>';
    subcomponents = component.split(sign);
    length = subcomponents.length;
    
    if(length == 2){
      let mod = subcomponents[0].trim();
      let value = subcomponents[1].trim();
      mods[mod] = {"sign": sign, "value":value};
    }
    sign = '=';
    subcomponents = component.split(sign);
    length = subcomponents.length;
    
    if(length == 2){
      let mod = subcomponents[0].trim();
      let value = subcomponents[1].trim();
      mods[mod] = {"sign": sign, "value":value};
    }
  }
  
  let results = await googleJsonToObj(query, id, "1736505371");
  
  const table = {};
  let wins =0;
  let losses = 0;
  
  for(let row of Object.values(results)){
    
    let id = row["ID"];
    
    let game = {};
    if(mods["TEAMA"]){
      game.name = mods["TEAMA"]["value"];
      if((row["Away Team"] == mods["TEAMA"]["value"] && row["Away Team Score"] > row["Home Team Score"]) || (row["Home Team"] == mods["TEAMA"]["value"] && row["Home Team Score"] >= row["Away Team Score"])){
        wins++;
        game.pos = "W";
      } else {
        losses++;
        game.pos = "L";
      }
      
    } else {
      game.name = "";
      game.pos =  "";
    }
    
    game.score = Math.abs(row["Away Team Score"] - row["Home Team Score"]);
    game.week = row["Week"];
    game.year = row["Year"];
    game.awayTeam = row["Away Team"];
    game.homeTeam = row["Home Team"];
    game.awayScore = row["Away Team Score"];
    game.homeScore = row["Home Team Score"];
    
    let flag = false;
    
    if(!(mods["COM"] || mods["MOV"]))
      flag = true;
    if(mods["COM"]){
      if(!mods["MOV"]){
        switch (mods["COM"]["sign"]){
          case "<":
            flag = game.awayScore + game.homeScore < mods["COM"]["value"] ? true : false;
            break;
          case ">":
            flag = game.awayScore + game.homeScore > mods["COM"]["value"] ? true : false;
            break;
         case "=":
            flag = game.awayScore + game.homeScore == mods["COM"]["value"] ? true : false;
            break;
        }
      } else {
        switch (mods["COM"]["sign"]){
          case "<":
            switch (mods["MOV"]["sign"]){
              case "<":
                flag = game.awayScore + game.homeScore < mods["COM"]["value"] && Math.abs(game.awayScore - game.homeScore) < mods["MOV"]["value"] ? true : false;
                break;
              case ">":
                flag = game.awayScore + game.homeScore < mods["COM"]["value"] && Math.abs(game.awayScore - game.homeScore) > mods["MOV"]["value"] ? true : false;
                break;
             case "=":
                flag = game.awayScore + game.homeScore < mods["COM"]["value"] && Math.abs(game.awayScore - game.homeScore) == mods["MOV"]["value"] ? true : false;
                break;
            }
            break;
          case ">":
            switch (mods["MOV"]["sign"]){
              case "<":
                flag = game.awayScore + game.homeScore > mods["COM"]["value"] && Math.abs(game.awayScore - game.homeScore) < mods["MOV"]["value"] ? true : false;
                break;
              case ">":
                flag = game.awayScore + game.homeScore > mods["COM"]["value"] && Math.abs(game.awayScore - game.homeScore) > mods["MOV"]["value"] ? true : false;
                break;
             case "=":
                flag = game.awayScore + game.homeScore > mods["COM"]["value"] && Math.abs(game.awayScore - game.homeScore) == mods["MOV"]["value"] ? true : false;
                break;
            }
            break;
         case "=":
            switch (mods["MOV"]["sign"]){
              case "<":
                flag = game.awayScore + game.homeScore == mods["COM"]["value"] && Math.abs(game.awayScore - game.homeScore) < mods["MOV"]["value"] ? true : false;
                break;
              case ">":
                flag = game.awayScore + game.homeScore == mods["COM"]["value"] && Math.abs(game.awayScore - game.homeScore) > mods["MOV"]["value"] ? true : false;
                break;
             case "=":
                flag = game.awayScore + game.homeScore == mods["COM"]["value"] && Math.abs(game.awayScore - game.homeScore) == mods["MOV"]["value"] ? true : false;
                break;
            }
            break;
        }
      }
    }
    if(mods["MOV"]){
      switch (mods["MOV"]["sign"]){
        case "<":
          flag = Math.abs(game.awayScore - game.homeScore) < mods["MOV"]["value"] ? true : false;
          break;
        case ">":
          flag = Math.abs(game.awayScore - game.homeScore) > mods["MOV"]["value"] ? true : false;
          break;
        case "=":
          flag = Math.abs(game.awayScore - game.homeScore) == mods["MOV"]["value"] ? true : false;
          break;
      }
    }
    if(flag)
      table[id] = game;
  }
  
  if(mods["TEAMA"] && table)
    buildTable(table, teams, `${wins} - ${losses}`);
  else
    buildTable(table, teams);
}
function buildTable(table, teams, record = ""){
  
  table = Object.values(table);
  
  if(table.length){
  
    let e = document.getElementById("ploading");
    
    e.textContent = `${table.length} Results`;
    if(record)
      e.textContent += `, W/L: ${record}`;

    e = document.getElementById("final-tbody");

    let html = "";
    let i = 0;
    
    for(let row of table){
      
      if(i%2){
        html += "<tr class='alt'>"
      } else {
        html += "<tr>"
      }
      
      html += `<td class='name'>${row.name} <span class='slot'>${row.pos}</span></td>`;
      
      html += `<td class='week'>Week ${row.week} ${row.year}</td>`;
      
        html += `<td class='game'><table class="scorebug"><tr><td class="team-logo"><img class="logo" src="${
        teams[row.awayTeam]["Logo"]
      }" alt="Away Team Logo" /></td><td class="team-info"><span class="teamname" long="${row.awayTeam}" short="${teams[row.awayTeam]["Abbreviation"]}">${row.awayTeam}</span></td><td class="team-scores away-score">${row.awayScore}</td></tr><tr><td class="team-logo"><img class="logo" src="${
        teams[row.homeTeam]["Logo"]
      }" alt="Home Team Logo" /></td><td class="team-info"><span class="teamname" long="${row.homeTeam}" short="${teams[row.homeTeam]["Abbreviation"]}">${row.homeTeam}</span></td><td class="team-scores home-score">${row.homeScore}</td></tr></table></td>`;
        
          
      
      html += `<td class='score'>${row.score}</td>`;
      
      html += "</tr>";
      i++;
    }
    e.innerHTML = html;

    loading("Done!","loading",false);
    
    e = document.getElementById("results");

    e.classList.remove("hidden");
  } else {
     let e = document.getElementById("ploading");
    e.textContent = `No Results...`;
    
    loading("Done!","loading",false);
    
    e = document.getElementById("results");

    e.classList.add("hidden");
  }
}
function buildQuery(){
 
  let flag = false;
  
  let team = "";
  let teamA = "";
  let teamB = "";
  let teamMod = "";
  let a,b,c,d,y,z;
  
  let e = document.getElementById("teamA");
  switch(e.value){
    case "ANY":
      a = document.getElementById("teamscore-label");
      a.textContent = "Team Score is ";
      c = document.getElementById("ahBox");
      c.parentElement.classList.add("hidden");
      c.checked = 0;
      y = document.getElementById("oppBox");
      y.checked = 0;
      y.parentElement.classList.add("hidden");
      break;
    default:
      flag = true;
      team = e.value;
      b = document.getElementById("teamah-label");
      b.textContent = `${team}`;
      c = document.getElementById("ahBox");
      c.parentElement.classList.remove("hidden");
      y = document.getElementById("oppBox");
      y.parentElement.classList.remove("hidden");
      if(c.checked) {
        d = document.getElementById("ahSelect")
        teamA = `${d.value} = "${team}" `;
      } else
        teamA = `(D = "${e.value}" OR E = "${e.value}") `;
      teamMod = `!TEAMA = ${e.value} `;
      a = document.getElementById("teamscore-label");
      a.textContent = `${team} Score is `;
  }
  e = document.getElementById("teamB");
  switch(e.value){
    case "ANY":
      a = document.getElementById("oppscore-label");
      a.textContent = "Opponent Score is ";
      break;
    default:
      c = document.getElementById("ahBox");
      if(e.value == team){
        a = document.getElementById("oppscore-label");
      a.textContent = "Opponent Score is ";
        e.value = "ANY";
      } else {
        a = document.getElementById("oppscore-label");
      a.textContent = `${e.value} Score is `;
        if(flag){
          if(c.checked) {
            d = document.getElementById("ahSelect");
            z = d.value == "D" ? "E" : "D";
            teamB = `AND ${z} = "${e.value}" `;
          } else
          teamB = `AND (D = "${e.value}" OR E = "${e.value}") `;
        }
        else {
          if(c.checked) {
            d = document.getElementById("ahSelect");
            z = d.value == "D" ? "E" : "D";
            teamB = `${z} = "${e.value}" `;
          } else
          teamB = `(D = "${e.value}" OR E = "${e.value}") `;
        }
        flag = true;
      }
  }
  
  let week = "";
  let year = "";
  let score = "";
  let commie = "";
  let mov = "";
  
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
    if(flag)
      week = `AND B = ${value} `;
    else
      week = `B = ${value} `;
    flag = true;
  }
  if(document.getElementById("yearBox").checked){
    let value = document.getElementById("year").value;
    if(flag)
      year = `AND C = ${value} `;
    else
      year = `C = ${value} `;
    flag = true;
  }
  if(document.getElementById("movBox").checked){
     
    let sign = document.getElementById("movSign").value;
    let value = document.getElementById("mov").value;
    if(value < 0){
      value = 0;
      document.getElementById("mov").value = 0;
    }
    mov = `!MOV ${sign} ${value} `;
  }
  if(document.getElementById("scoreBox").checked){
    let sign = document.getElementById("scoreSign").value;
    let value = document.getElementById("score").value;
    
    if(team)
      if(c.checked){
        teamA = `(${d.value} = "${team}" AND ${String.fromCharCode(d.value.charCodeAt(0) + 2)} ${sign} ${value}) `;
      } else
        teamA = `((D = "${team}" AND F ${sign} ${value}) OR (E = "${team}" AND G ${sign} ${value})) `;
    else {
      
      if(flag)
        score = `AND (F ${sign} ${value}) OR (G ${sign} ${value}) `;
      else
        score = `(F ${sign} ${value}) OR (G ${sign} ${value}) `;
      
    }
    flag = true;
  }
  if(document.getElementById("oppBox").checked){
    let sign = document.getElementById("oppScoreSign").value;
    let value = document.getElementById("oppScore").value;
    
    if(z){
        teamB = `AND ${z} = "${e.value}" AND ${String.fromCharCode(z.charCodeAt(0) + 2)} ${sign} ${value}) `;
      } else {
        if(e.value != "ANY")
          teamB = `AND ((D = "${e.value}" AND F ${sign} ${value}) OR (E = "${e.value}" AND G ${sign} ${value})) `;
        else 
          teamA = `( E = "${team}" AND F ${sign} ${value} ) OR ( D = "${team}" AND G ${sign} ${value}) `;
      }
    
    flag = true;
  }
  if(document.getElementById("comBox").checked){
    let sign = document.getElementById("comSign").value;
    let value = document.getElementById("commie").value;
    if(value < 0){
      value = 0;
      document.getElementById("mov").value = 0;
    }
    commie = `!COM ${sign} ${value} `;
  }
  
  let query = `SELECT * `;
  
  if(flag){
    query += `WHERE `
    if(teamA)
      query += teamA;
    if(teamB)
      query += teamB;
    if(week)
      query += week;
    if(year)
      query += year;
    if(score)
      query += score;
  }
  
  query += mov;
  query += commie;
  query += teamMod;
  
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
  
  e = document.getElementById("year");
  for(let season of Object.values(seasons)){
    addOption(e, season["Year"], season["Year"]);
  }
  e = document.getElementById("teamA");
  f = document.getElementById("teamB");
  for(let team of Object.values(teams)){
    addOption(e,team["Name"],team["Name"]);
    addOption(f,team["Name"],team["Name"]);
  }
  loading("Done!","loading",false);
}

window.addEventListener('resize', onResize);
go();