async function getMVPData() {
  const awardName = "MVP";
  const id = "19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA"
  const query = encodeURIComponent("SELECT * WHERE B = '" + awardName +"'");

  let votes = await googleJsonToObj(query, id);
  
  const years = {};
    
  for (const row of Object.values(votes)) {
    
    let playerName = "";
    let year = 0;
    let score = 0;
    year = row["award year"];
    if (!years[year]) {
      years[year] = { "topPlayer": "", "topScore": 0 };
        }
    playerName = row["name"];
    if (!years[year][playerName]) {
      years[year][playerName] = 0;
    }
    score = row["vote value"];
    years[year][playerName] += score;
    if (years[year][playerName] > years[year]["topScore"]) {
      years[year]["topPlayer"] = playerName;
      years[year]["topScore"] = years[year][playerName];
    }
  }
  return years;
}

async function buildTable(years, seasons, teams){
  const table = {};
  for (const [year, playerData] of Object.entries(years)) {
    
    table[year] = await getPlayerData(year, playerData.topPlayer, seasons, teams);
    
  }
  return table;
}

async function getPlayerData(year, playerName,seasons, teams){
  
  const playersId = "1Ymgh8zdDIAStSANGvh2FEH2wQAcMZmVK704BFZUSOp4";
  const playerIdQuery = encodeURIComponent(`SELECT * WHERE A = "${playerName}"`);
  let player = await googleJsonToObj(playerIdQuery, playersId);

  const playerId = player[playerName]["ID"];
  const playerGid = player[playerName]["Stats GID"];

  const yearQuery = encodeURIComponent(`SELECT * WHERE A = "${year}"`);
  let yearScore = await googleJsonToObj(yearQuery, playerId);

  let pos, headshot, score, starts, avg, rank, posRank;
  
  let teamsPlayedFor = {};
  
  for (let [key, value] of Object.entries(yearScore[year])) {
    if (parseInt(value) > 0) {
      let split = key.split(' ')[0];
      if (teams[split]) {
        if(!teamsPlayedFor[split])
          teamsPlayedFor[split] = teams[split];
      }
    }
  }
  
  pos = player[playerName]["Position"];
  headshot = player[playerName]["Headshot"];
  
  let teamsString = "";
  
  for(let value of Object.values(teamsPlayedFor)){
    if(!teamsString)
      teamsString = value["Abbreviation"];
    else
      teamsString += `, ${value["Abbreviation"]}`;
  }
  
const row = {
  "year": year,
  "pos": pos,
  "logo": headshot,
  "name": playerName,
  "teams": teamsString,
  "score": yearScore[year]["Points"],
  "starts": yearScore[year]["Starts"],
  "avg": yearScore[year]["Avg"],
  "rank": yearScore[year]["Rank"],
  "posrank": yearScore[year]["PosRank"]
};
  
return row;
  
}
function insertTableRows(data){
  var i = 0;
  var table = "";
  for(var [year,row] of Object.entries(data)){
    avg = Math.round(row.avg * 100)/100;
    if(!i%2){
      table += "<tr>"
      } else {
        table += "<tr class='alt'>"
      }
    table += `<td>${row.year}</td>`;
    table += `<td>${row.pos}</td>`;
    table += `<td class='name'><span><img class='logo' src='${row.logo}' alt='player headshot'/>`;
    table += `${row.name}&nbsp;<span class='short'>${row.teams}</span></span></td>`;
    table += `<td>${row.score}</td>`;
    table += `<td class="starts">${row.starts}</td>`;
    table += `<td class="avg">${avg}</td>`;
    table += `<td class="rank">${row.rank}</td>`;
    table += `<td class="posrank">${row.posrank}</td></tr>`;
    i++;
  }
  var e = document.getElementById("final-tbody");
  e.innerHTML = table;
  var g = document.getElementById("loading");
  g.classList.add("hidden");
  var f = document.getElementById("award");
  f.classList.remove("hidden");
  
  onResize();
}

function insertYears(data){
  
  const e = document.getElementById("yearSelector");
  for(var [year,row] of Object.entries(data)){
   addOption(e,year,year); 
  }
}

function addOption(selectElement, text, value) {
  var option = document.createElement('option');
  option.text = text;
  option.value = value;
  selectElement.append(option);
}
async function getDetails(year){
  const awardName = "MVP";
  const id = "19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA"
  const query = encodeURIComponent(`SELECT * WHERE (B = '${awardName}') AND (C = ${year})`);
  
  let votes = await googleJsonToObj(query, id);
  
 const nominees = {};
  var topPlayer = "";
  var topScore = 0;
  
  for (const row of Object.values(votes)) {    
    let playerName = "";
    let score = 0;
    
    playerName = row["name"];
    if (!nominees[playerName]) {
      nominees[playerName] = {};
      nominees[playerName]["score"] = 0;
      nominees[playerName]["votes"] = 0;
    }
    
    score = row["vote value"];
    nominees[playerName]["score"] += score;
    if(score == 5){
      nominees[playerName]["votes"]++;
    }
    if (nominees[playerName]["score"] > topScore) {
      topPlayer = playerName;
      topScore = nominees[playerName]["score"];
    }
  }
  
  return nominees;
}
async function buildDetailsHTML(year, votes,seasons, teams){
  
  const table = {};
  
  for (const [name, playerData] of Object.entries(votes)) {
    table[name] = await getPlayerData(year, name, seasons, teams);
    table[name].votes = playerData.votes;
  }
  return table;
}
async function insertDetails(data, teams){
  var table = "";
  var winnerTable = "";
  var avg;
  var votes;
  var i = -1;
  var winnerName;
  var winnerPos;
  var winnerHeadshot;
  var winnerTeams;
  var winnerVotes;
  
  for(var [name,row] of Object.entries(data)){
    avg = Math.round(row.avg * 100)/100;
    votes = row.votes;
    if(i == -1){
      winnerName = name;
      winnerPos = row.pos;
      winnerHeadshot = row.logo;
      
      winnerTeams = getTeamNames(row.teams, teams);
      
      winnerVotes = votes;
      winnerTable += `<tr><td>${row.score}</td>`;
      winnerTable += `<td>${row.starts}</td>`;
      winnerTable += `<td>${avg}</td>`;
      winnerTable += `<td>${row.rank}</td>`;
      winnerTable += `<td>${row.posrank}</td></tr>`;
    } else {
      let rank = getOrdinal(i+2);
      if(!i%2){
      table += "<tr>"
      } else {
        table += "<tr class='alt'>"
      }
      table += `<td>${rank}</td>`;
      table += `<td>${row.pos}</td>`;
      table += `<td class='name'><span><img class='logo' src='${row.logo}' alt='player headshot'/>`;
      if(votes > 0){ table += `${row.name} (${votes})&nbsp;<span class='short'>${row.teams}</span></span></td>`;
      } else { table += `${row.name}&nbsp;<span class='short'>${row.teams}</span></span></td>`;
      }
      table += `<td>${row.score}</td>`;
      table += `<td>${row.starts}</td>`;
      table += `<td>${avg}</td>`;
      table += `<td>${row.rank}</td>`;
      table += `<td>${row.posrank}</td></tr>`;
    }
    i++;
  }
  let e = document.getElementById("logo");
  e.src = winnerHeadshot ? winnerHeadshot: "https://lh3.googleusercontent.com/d/17i8-h8BjwSx1Jjt9zHl9RxXokGI1pqHJ";
  e = document.getElementById("winnerName");
  e.innerHTML = winnerName;
  e = document.getElementById("pos");
  e.innerHTML = winnerPos;
  e = document.getElementById("winnerTeams");
  e.innerHTML = winnerTeams;
  e = document.getElementById("winnerVotes");
  e.innerHTML = winnerVotes + " 1st Place Votes";
  e = document.getElementById("winner-tbody");
  e.innerHTML = winnerTable;
  e = document.getElementById("also-tbody");
  if(table){
    e.innerHTML = table;
    e = document.getElementById("alsoTable");
    e.classList.remove("hidden");
  } else {
    e = document.getElementById("alsoTable");
    e.classList.add("hidden");
  }
  onResize();
}
function getTeamNames(teamsString, teams){
  
  var teamNames = "";
  for(let team of teamsString.split(',')){
    team = team.trim();
    
    let value = teams[team]["Name"];
    
    if (!teamNames) {
      teamNames = value;
    } else if (teamNames.indexOf(value) === -1) {
      teamNames += ", " + value;
    }
  }
  return teamNames;
}
async function getTeamName(team){
  const query = encodeURIComponent("SELECT A WHERE H = '" + team+"'");
  const id = '1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY';
  const url = 'https://docs.google.com/spreadsheets/d/' + id + '/gviz/tq?tqx=out:json&tq='+ query;
  
  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  return json.table.rows[0].c[0].v;
}
function getOrdinal(number) {
  // Handle negative numbers
  if (number < 0) {
    return getOrdinal(-number) + 'th';
  }
  
  const ones = number % 10;
  const tens = (number % 100 - ones) / 10;

  let suffix;
  if (tens === 1) {
    suffix = "th";
  } else if (ones === 1) {
    suffix = "st";
  } else if (ones === 2) {
    suffix = "nd";
  } else if (ones === 3) {
    suffix = "rd";
  } else {
    suffix = "th";
  }

  return number + suffix;
}
async function handleYearSelector(){
  
  let seasons = await googleJsonToObj(`SELECT *`, "1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4");
  let teams = await googleJsonToObj(`SELECT *`, "1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY");
 
  for(let team of Object.values(teams)){
    teams[team["Short Code"]] = team;
  }
  
  let e = document.getElementById("yearSelector");
  let year = e.value;
  e = document.getElementById("reg");
  e.classList.add("left-option");
  e.classList.remove("left-option-active");
  e = document.getElementById('fin');
  e.classList.add("right-option-active");
  e.classList.remove("right-option");
  
  e = document.getElementById("headline");
  e.innerHTML = `League of Brothers MVP ${year}`;
  
  e = document.getElementById("award");
  e.classList.add("hidden");
  e = document.getElementById("awardYear");
  e.classList.add("hidden");
  e = document.getElementById("loading");
  e.classList.remove("hidden");
  
  
  
  votes = Object.fromEntries(
    Object.entries(await getDetails(year)).sort(([, a], [, b]) => b.score - a.score)
  );
  
  table = await buildDetailsHTML(year, votes, seasons, teams);
  
  await insertDetails(table, teams);
  
  e = document.getElementById("loading");
  e.classList.add("hidden");
  e = document.getElementById("awardYear");
  e.classList.remove("hidden");
}
async function handleAllSelector(e){
  let f = e.parentElement;
  f.classList.add("left-option-active");
  f.classList.remove("left-option");
  let g = document.getElementById("fin");
  g.classList.add("right-option");
  g.classList.remove("right-option-active");
  g = document.getElementById("awardYear");
  g.classList.add("hidden");
  g = document.getElementById("award");
  g.classList.remove("hidden");
  g = document.getElementById("headline");
  g.innerHTML = "League of Brothers MVP";
  
}
function onResize() {
  // Your code to handle screen width change goes here
  
 if(window.innerWidth < 507){
   setShortHeaders();
 } else {
   setLongHeaders();
 }
}

function setShortHeaders(){
  var tables = document.getElementsByClassName("playerTable");
  for(table of tables){
    var thead = table.querySelector('thead');
    var suf = ""
    thead.querySelectorAll('th').forEach(th => {
      if(th.innerHTML.indexOf('▼') > -1){
        suf = " ▼";
      } else if(th.innerHTML.indexOf('▲') > -1){
        suf = " ▲";
      } else {
        suf = "";
      }
      if(th.innerHTML.indexOf('Points') > -1){
        th.innerHTML = 'Pts' + suf;
      } else if(th.innerHTML.indexOf('Starts') > -1){
        th.innerHTML = 'Sts' + suf;
      } else if(th.innerHTML.indexOf('Rank') > -1){
        th.innerHTML = 'Rnk' + suf;
      }
      if(th.innerHTML.indexOf('PosRank') > -1){
        th.innerHTML = 'PsRnk' + suf;
      }
    });
  }
}

function setLongHeaders(){
  var tables = document.getElementsByClassName("playerTable");
  for(table of tables){
    var thead = table.querySelector('thead');
    var suf = ""
    thead.querySelectorAll('th').forEach(th => {
      if(th.innerHTML.indexOf('▼') > -1){
        suf = " ▼";
      } else if(th.innerHTML.indexOf('▲') > -1){
        suf = " ▲";
      } else {
        suf = "";
      }
      if(th.innerHTML.indexOf('Pts') > -1){
        th.innerHTML = 'Points' + suf;
      } else if(th.innerHTML.indexOf('Sts') > -1){
        th.innerHTML = 'Starts' + suf;
      } else if(th.innerHTML.indexOf('Rnk') > -1){
        th.innerHTML = 'Rank' + suf;
      }
      if(th.innerHTML.indexOf('PsRnk') > -1){
        th.innerHTML = 'PosRank' + suf;
      }
    });
  }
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
async function go(){
  let year = 2011
  
  let seasons = await googleJsonToObj(`SELECT *`, "1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4");
  let teams = await googleJsonToObj(`SELECT *`, "1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY");
  
  for(let team of Object.values(teams)){
    teams[team["Short Code"]] = team;
  }
  
  years = await getMVPData();
  
  table = await buildTable(years, seasons, teams);
  
  insertYears(years);
  insertTableRows(table);
}
window.addEventListener('resize', onResize);
go();
