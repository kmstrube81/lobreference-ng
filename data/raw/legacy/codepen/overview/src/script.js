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
let standings;
let scores;
var globalYear;
loading("Loading Seasons...", "loading");
googleJsonToObj("SELECT *", "1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4")
  .then((data) => {
    seasons = data;
    loading("Loaded Seasons!", "loading");
  
  globalYear = getMaxIndex(seasons);
  
  loading("Loading Scores...", "loading");
googleJsonToObj("SELECT *", seasons[globalYear]["ID"],0,1,"B")
  .then((data) => {
    scores = data;
    loading("Loaded Scores!", "loading");
  })
  .catch((error) => {
    loading(`Error loading object: ${error}`, "loading", false, true);
  });
  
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

function buildTable(){
  
  let properties = standings;
  
  var tableArr = new Array();
  var i = 0;
  var short;
  var logo;
  var name = properties["rank" + (i+1) + "team"];
  
  while(name){
    short = teams[name]["Short Code"];
    logo = teams[name]["Logo"];
    tableArr[i] = [i+1, logo, name, short, properties["team"+short+"wins"]+"-"+properties["team"+short+"losses"], properties["team"+short+"pointsfor"],properties["team"+short+"pointsagainst"],properties["team"+short+"divwins"]+"-"+properties["team"+short+"divlosses"],properties["team"+short+"homewins"]+"-"+properties["team"+short+"homelosses"],properties["team"+short+"awaywins"]+"-"+properties["team"+short+"awaylosses"]]
    i++;
    name = properties["rank" + (i+1) + "team"];
  }
  
  i=0;
  
  let playerTable = document.createElement("table");
  playerTable.className = "playerTable";
  let thead = document.createElement("thead");
  let tr = document.createElement("tr");
  tr.className = "hed1";
  let th = document.createElement("th");
  th.colSpan = 8;
  th.textContent = "Standings";
  tr.appendChild(th);
  thead.appendChild(tr);
  
  tr = document.createElement("tr");
  tr.className = "hed2";
  
  th = document.createElement("th");
  th.className = "rank";
  th.textContent = "Rank";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "name";
  th.textContent = "Team Name";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "frecord";
  th.textContent = "Record";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "fpf";
  th.textContent = "Points For";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "fpa";
  th.textContent = "Points Against";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "fdrecord";
  th.textContent = "Div Record";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "fhrecord";
  th.textContent = "Home Record";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "farecord";
  th.textContent = "Road Record"
  tr.appendChild(th);
  
  thead.appendChild(tr);
  playerTable.appendChild(thead);
  
  let tbody = document.createElement("tbody");
  
  let table = "";
  for(let n = 0; n < tableArr.length; n++){
    if(n%2 == 0)
      table += "<tr>";
    else
      table += '<tr class="alt">';
    table += '<td class="rank">'+tableArr[n][0]+'</td>';
    table += '<td class="name"><span><img class="logo" src="'+tableArr[n][1]+'" />'+tableArr[n][2]+'<span class="short">&nbsp;'+tableArr[n][3]+'</span></span></td>';
    table += '<td class="frecord">'+tableArr[n][4]+'</td>';
    table += '<td class="fpf">'+tableArr[n][5]+'</td>';
    table += '<td class="fpa">'+tableArr[n][6]+'</td>';
    table += '<td class="fdrecord">'+tableArr[n][7]+'</td>';
    table += '<td class="fhrecord">'+tableArr[n][8]+'</td>';
    table += '<td class="farecord">'+tableArr[n][9]+'</td>';
    table += '</tr>';
  }
  let e = document.getElementById("final");
  tbody.innerHTML = table;
  
  playerTable.appendChild(tbody);
 e.appendChild(playerTable);

}
async function getGamesFinals(year) {
  const id = "1i8cIG7hqDObRI22nu-6brba-uN7gntTtcwqS3_zu6io";
  const gid = "1736505371";

  let finals;
  try {
    finals = await googleJsonToObj(`SELECT * WHERE C = ${year}`, id, gid);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }

  const games = new Array();

  for (let row of Object.values(finals)) {
    let game = {};

    game.gameid = row["ID"];
    game.week = row["Week"];
    game.year = row["Year"];
    game.awayTeam = row["Away Team"];
    game.homeTeam = row["Home Team"];
    game.awayScore = row["Away Team Score"];
    game.homeScore = row["Home Team Score"];

    games.push(game);
  }
  return games;
}
function insertFinals(games, title) {
  let html = "";
  let awayClass;
  let homeClass;
  let e = document.createElement("div");

  let active = "";

  for (let game of games) {
    
    active = "";

    awayClass = "";
    homeClass = "";
    if (game.homeScore < game.awayScore) homeClass = "losing";
    else awayClass = "losing";
   
      html += `<div class="scorebug" week="${game.week}" gameid="${game.id}">`;
      html +=  `<div class="title">${title}</div>`;
    html += `<div class="teams">`;
      html += `<div class="left-side">`;
      html += `<ul class="team-info">`;
      html += `<li class="away-team ${awayClass}"> <img class="logo" src="${
        teams[game.awayTeam]["Logo"]
      }" alt="Away Team Logo" /><span>${game.awayTeam}</span></li>`;
      html += `<li class="home-team ${homeClass}"> <img class="logo" src="${
        teams[game.homeTeam]["Logo"]
      }" alt="Away Team Logo" /><span>${game.homeTeam}</span></li>`;
      html += `</ul>`;
      html += `<ul class="team-scores">`;
      html += `<li class="away-score ${awayClass}">${game.awayScore}</li>`;
      html += `<li class="home-score ${homeClass}">${game.homeScore}</li>`;
      html += `</ul>`;
    html += `</div>`;
      html += `</div>`;
      html += `</div>`;
    
  }
  e.innerHTML = html;
  let f = document.getElementById("left");
  
  f.appendChild(e);
}
async function getPlayoffGamesFinals(year) {
  const id = "1Kg8lIOO26g6onbiObGNFudKLWzmNYUtiEYQ72rw1yts";
  const gid = "1021485839";

  const query = encodeURIComponent(`SELECT * WHERE C = ${year}`);
  
  let gameFinals;
  try{
    gameFinals = await googleJsonToObj(query, id, gid);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }

  let games = new Array();
  
  for (let row of Object.values(gameFinals)) {
    let game = {};

    game.gameid = row["ID"];
    game.week = row["Type"];
    game.year = row["Year"];
    game.awayTeam = row["Away Team"];
    game.awaySeed = row["Away Seed"];
    game.homeTeam = row["Home Team"]
    game.homeSeed = row["Home Seed"];
    game.awayScore = row["Away Team Score"];
    game.homeScore = row["Home Team Score"];
    game.hfa = row["HFA"];
    
    games.push(game);
  }
  return games;
}
function insertPlayoffFinals(games) {
  let html = "";
  
  let e = document.createElement("div");
  e.className = "scores";
  
  let type = "1";
  let bb = intToRoman(globalYear - 2010);
  
  let title = `Becker Bowl ${bb}`;
  
  html += getPlayoffScoreBugHTML(games, type, title);
  
  e.innerHTML = html;
  
  let f = document.getElementById("left");
  
  f.appendChild(e);
}
function getPlayoffScoreBugHTML(games, week, title){
  
  let html = "";
  let active = "";
  let awayClass = "";
  let homeClass = "";
  
  let champGames =  games.filter((game) => {
    return game.week === week
  });
  
  if(champGames.length == 1){
    let game = champGames[0];
    
    active = "";

    awayClass = "";
    homeClass = "";
    if (game.homeScore < game.awayScore)
      homeClass = "losing";
    else
      awayClass = "losing";
    
    html += `<div class="scorebug" week="${game.week}" year="${game.year}" gameid="${game.gameid}">`;
    html +=  `<div class="title">${title}</div>`;
    html += `<div class="teams">`;
    html += `<div class="left-side">`;
    html += `<ul class="team-info">`;
    html += `<li class="away-team ${awayClass}"> <img class="logo" src="${
    teams[game.awayTeam]["Logo"]
  }" alt="Away Team Logo" /><span>${game.awayTeam}</span></li>`;
    html += `<li class="home-team ${homeClass}"> <img class="logo" src="${
    teams[game.homeTeam]["Logo"]
  }" alt="Away Team Logo" /><span>${game.homeTeam}</span></li>`;
    html += `</ul>`;
    html += `<ul class="team-scores">`;
    html += `<li class="away-score ${awayClass}">${game.awayScore}</li>`;
    html += `<li class="home-score ${homeClass}">${game.homeScore}</li>`;
    html += `</ul>`;
    html += `</div>`;
    html += `</div>`;
    html += `</div>`;
    
  } else if(champGames.length > 1){
    let game = {};
          
    game.awayTeam = champGames[0].awayTeam;
    game.homeTeam = champGames[0].homeTeam;
    game.awayTeam2 = champGames[1].awayTeam;
    game.homeTeam2 = champGames[1].homeTeam;
    if(game.awayTeam == game.awayTeam2 && game.homeTeam == game.homeTeam2){
      game.awayScore = parseInt(champGames[0].awayScore) + parseInt(champGames[1].awayScore);
      game.awayScore1 = champGames[0].awayScore;
      game.awayScore2 = champGames[1].awayScore;
      game.homeScore = parseInt(champGames[0].homeScore) + parseInt(champGames[1].homeScore);
      game.homeScore1 = champGames[0].homeScore;
      game.homeScore2 = champGames[1].homeScore;
      game.week = champGames[0].week;
      game.year = champGames[0].year;
      game.gameid = champGames[0].gameid;

     
        active = "";

      if (game.homeScore < game.awayScore)
        homeClass = "losing";
      else
        awayClass = "losing";

      html += `<div class="scorebug" week="${game.week}" year="${game.year}" gameid="${game.gameid}">`;
      html +=  `<div class="title">${title}</div>`;
      html += `<div class="teams">`;
      html += `<div class="left-side">`;
      html += `<ul class="team-info">`;
      html += `<li class="away-team ${awayClass}"> <img class="logo" src="${
      teams[game.awayTeam]["Logo"]
    }" alt="Away Team Logo" /><span>${game.awayTeam}</span></li>`;
      html += `<li class="home-team ${homeClass}"> <img class="logo" src="${
      teams[game.homeTeam]["Logo"]
    }" alt="Away Team Logo" /><span>${game.homeTeam}</span></li>`;
      html += `</ul>`;
      html += `<ul class="team-scores two-weeks">`;
      html += `<li class="away-score ${awayClass}">${game.awayScore1}</li>`;
      html += `<li class="home-score ${homeClass}">${game.homeScore1}</li>`;
      html += `</ul>`;
      html += `<ul class="team-scores two-weeks">`;
      html += `<li class="away-score ${awayClass}">${game.awayScore2}</li>`;
      html += `<li class="home-score ${homeClass}">${game.homeScore2}</li>`;
      html += `</ul>`;
      html += `<ul class="team-scores">`;
      html += `<li class="away-score ${awayClass}">${game.awayScore}</li>`;
      html += `<li class="home-score ${homeClass}">${game.homeScore}</li>`;
      html += `</ul>`;
      html += `</div>`;
      html += `</div>`;
      html += `</div>`;
    } else {
      let game = champGames[0];

      active = "";

      awayClass = "";
      homeClass = "";
      if (game.homeScore < game.awayScore)
        homeClass = "losing";
      else
        awayClass = "losing";

      html += `<div class="scorebug" week="${game.week}" year="${game.year}" gameid="${game.gameid}">`;
      html +=  `<div class="title">${title}</div>`;
      html += `<div class="teams">`;
      html += `<div class="left-side">`;
      html += `<ul class="team-info">`;
      html += `<li class="away-team ${awayClass}"> <img class="logo" src="${
      teams[game.awayTeam]["Logo"]
    }" alt="Away Team Logo" /><span>${game.awayTeam}</span></li>`;
      html += `<li class="home-team ${homeClass}"> <img class="logo" src="${
      teams[game.homeTeam]["Logo"]
    }" alt="Away Team Logo" /><span>${game.homeTeam}</span></li>`;
      html += `</ul>`;
      html += `<ul class="team-scores">`;
      html += `<li class="away-score ${awayClass}">${game.awayScore}</li>`;
      html += `<li class="home-score ${homeClass}">${game.homeScore}</li>`;
      html += `</ul>`;
      html += `</div>`;
      html += `</div>`;
      html += `</div>`;
      
      game = champGames[1];
    
      active = "";

      awayClass = "";
      homeClass = "";
      if (game.homeScore < game.awayScore)
        homeClass = "losing";
      else
        awayClass = "losing";

      html += `<div class="scorebug" week="${game.week}" year="${game.year}" gameid="${game.gameid}">`;
      html +=  `<div class="title">${title}</div>`;
      html += `<div class="teams">`;
      html += `<div class="left-side">`;
      html += `<ul class="team-info">`;
      html += `<li class="away-team ${awayClass}"> <img class="logo" src="${
      teams[game.awayTeam]["Logo"]
    }" alt="Away Team Logo" /><span>${game.awayTeam}</span></li>`;
      html += `<li class="home-team ${homeClass}"> <img class="logo" src="${
      teams[game.homeTeam]["Logo"]
    }" alt="Away Team Logo" /><span>${game.homeTeam}</span></li>`;
      html += `</ul>`;
      html += `<ul class="team-scores">`;
      html += `<li class="away-score ${awayClass}">${game.awayScore}</li>`;
      html += `<li class="home-score ${homeClass}">${game.homeScore}</li>`;
      html += `</ul>`;
      html += `</div>`;
      html += `</div>`;
      html += `</div>`;
    }
  }
  return html;
}
async function getMVPData(year) {
  const awardName = "MVP";
  const id = "19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA"
  const query = encodeURIComponent(`SELECT * WHERE B = '${awardName}' AND C = ${year}`);

  let votes = await googleJsonToObj(query, id);
  
  const players = {};
  let topPlayer;
  let topScore = 0;
  
  for (const row of Object.values(votes)) {

    let playerName;
    let score = 0;

    playerName = row["name"];
    if (!players[playerName]) {
      players[playerName] = {
        "name": playerName,
        "score": 0
      };
    }
    score = row["vote value"];
    players[playerName].score += score;
    if (players[playerName].score > topScore) {
      topPlayer = playerName;
      topScore = players[playerName].score;
    }
  }
  if(topPlayer)
    players["topPlayer"] = topPlayer;
  return players;
}
function insertMVPTable(topPlayer){
  
  let teamsPlayedFor = {};
  
  for (let [key, value] of Object.entries(scores[topPlayer])) {
    if (parseInt(value) > 0) {
      let split = key.split(' ')[0];
      if (teams[split]) {
        if(!teamsPlayedFor[split])
          teamsPlayedFor[split] = teams[split];
      }
    }
  }
  
  let pos = players[topPlayer]["Position"];
  let headshot = players[topPlayer]["Headshot"];
  
  let teamsString = "";
  
  for(let value of Object.values(teamsPlayedFor)){
    if(!teamsString)
      teamsString = value["Abbreviation"];
    else
      teamsString += `, ${value["Abbreviation"]}`;
  }
  
  
  let div = document.createElement("div");
  div.className = "tablePadding";
  let playerTable = document.createElement("table");
  playerTable.className = "playerTable";
  
  let thead = document.createElement("thead");
  let tr = document.createElement("tr");
  tr.className = "hed1";
  let th = document.createElement("th");
  th.colSpan = 7;
  th.textContent = `${globalYear} MVP`;
  tr.appendChild(th);
  thead.appendChild(tr);
  
  tr = document.createElement("tr");
  tr.className = "hed2";
  th = document.createElement("th");
  th.className = "pos";
  th.textContent = "POS";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "name";
  th.textContent = "Name";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "score";
  th.textContent = "Points";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "starts";
  th.textContent = "Starts";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "avg";
  th.textContent = "Avg";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "rank";
  th.textContent = "Rank";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "posrank";
  th.textContent = "PosRank";
  tr.appendChild(th);
  
  thead.appendChild(tr);
  playerTable.appendChild(thead);
  
  let tbody = document.createElement("tbody");
  
  tr = document.createElement("tr");
  let td = document.createElement("td");
  td.className = "pos";
  td.textContent = pos;
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "name";
  td.innerHTML = `<span><img class='logo' src='${headshot}' alt='player headshot'/>${topPlayer}&nbsp;<span class='short'>${teamsString}</span></span>`;
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "score";
  td.textContent = scores[topPlayer][`Points`];
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "starts";
  td.textContent = scores[topPlayer][`Starts`];
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "avg";
  td.textContent = scores[topPlayer][`Avg`];
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "rank";
  td.textContent = scores[topPlayer][`Rank`];
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "posrank";
  td.textContent = scores[topPlayer][`PosRank`];
  tr.appendChild(td);
  
  tbody.appendChild(tr);
  playerTable.appendChild(tbody);
  div.appendChild(playerTable);
  
  let f = document.getElementById("left");
  
  f.appendChild(div);
}
async function getOttYData(year) {
  const awardName = "Owner of the Year";
  const id = "19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA"
  const query = encodeURIComponent(`SELECT * WHERE B = '${awardName}' AND C = ${year}`);

  let votes = await googleJsonToObj(query, id);
  
  const players = {};
  let topPlayer;
  let topScore = 0;
  
  for (const row of Object.values(votes)) {

    let playerName;
    let score = 0;

    playerName = row["name"];
    if (!players[playerName]) {
      players[playerName] = {
        "name": playerName,
        "score": 0
      };
    }
    score = row["vote value"];
    players[playerName].score += score;
    if (players[playerName].score > topScore) {
      topPlayer = playerName;
      topScore = players[playerName].score;
    }
  }
  if(topPlayer)
    players["topPlayer"] = topPlayer;
  return players;
}
async function insertOttyTable(topPlayer){
  
  let owners;
  try { 
    owners = await googleJsonToObj(`SELECT *`, "10cqIJpoWFq-5iu2k4rvHdmuyX7uCIZgMXiccoc5PYWc");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
   let stats;
  try {
    stats = await googleJsonToObjStats(`SELECT A,B`, owners[topPlayer].id);
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  const team = parseOwnershipHistory(globalYear, stats.ownershiphistory);
  const headshot = stats.logo ? stats.logo : "https://lh3.googleusercontent.com/d/17i8-h8BjwSx1Jjt9zHl9RxXokGI1pqHJ";
  
  const abr = teams[team]["Abbreviation"]
  const short = teams[team]["Short Code"]
 
  const properties = standings;
  
  var finish;
  var record = properties[`team${short}wins`] +"-" +properties[`team${short}losses`];
  var drecord = properties[`team${short}divwins`] +"-" +properties[`team${short}divlosses`];
  var pf = properties[`team${short}pointsfor`];
  var pa = properties[`team${short}pointsagainst`];
  
  for(let [key, value] of Object.entries(properties)){
    if(value == team){
        finish = key;
        break;
    }
  }
  
  finish = getOrdinal(getValueBetween(finish, "rank", "team")); 
  
  let div = document.createElement("div");
  div.className = "tablePadding";
  let playerTable = document.createElement("table");
  playerTable.className = "playerTable";
  
  let thead = document.createElement("thead");
  let tr = document.createElement("tr");
  tr.className = "hed1";
  let th = document.createElement("th");
  th.colSpan = 6;
  th.textContent = `${globalYear} Owner of the Year`;
  tr.appendChild(th);
  thead.appendChild(tr);
  
  tr = document.createElement("tr");
  tr.className = "hed2";
  
  th = document.createElement("th");
  th.className = "name";
  th.textContent = "Name";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "finish";
  th.textContent = "Finish";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "record";
  th.textContent = "Record";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "pf";
  th.textContent = "Points For";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "pa";
  th.textContent = "Points Against";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "drecord";
  th.textContent = "Div Record";
  tr.appendChild(th);
  
  thead.appendChild(tr);
  playerTable.appendChild(thead);
  
  let tbody = document.createElement("tbody");
  
  tr = document.createElement("tr");
 
  
  let td = document.createElement("td");
  td.className = "name";
  td.innerHTML = `<span><img class='logo' src='${headshot}' alt='player headshot'/>${topPlayer}&nbsp;<span class='short'>${abr}</span></span>`;
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "finish";
  td.textContent = finish;
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "record";
  td.textContent = record;
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "pf";
  td.textContent = pf;
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "pa";
  td.textContent = pa;
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "drecord";
  td.textContent = drecord;
  tr.appendChild(td);
  
  tbody.appendChild(tr);
  playerTable.appendChild(tbody);
  
  div.appendChild(playerTable);
  
  let f = document.getElementById("left");
  
  f.appendChild(div);
}
async function getJayCutlerData(year) {
  const awardName = "Jay Cutler Award";
  const id = "19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA"
  const query = encodeURIComponent(`SELECT * WHERE B = '${awardName}' AND C = ${year}`);

  let votes = await googleJsonToObj(query, id);
  
  const players = {};
  let topPlayer;
  let topScore = 0;
  
  for (const row of Object.values(votes)) {

    let playerName;
    let score = 0;

    playerName = row["name"];
    if (!players[playerName]) {
      players[playerName] = {
        "name": playerName,
        "score": 0
      };
    }
    score = row["vote value"];
    players[playerName].score += score;
    players[playerName].blurb = row["blurb"];
    if (players[playerName].score > topScore) {
      topPlayer = playerName;
      topScore = players[playerName].score;
    }
  }
  if(topPlayer)
    players["topPlayer"] = topPlayer;
  return players;
}
function insertJayCutlerTable(topPlayer, votes){
  
  let isPlayer = false;
  
  if(players[topPlayer]){
    isPlayer = true;
  }
  
   let teamsPlayedFor = {};
  if(isPlayer){
    for (let [key, value] of Object.entries(scores[topPlayer])) {
      if (parseInt(value) > 0) {
        let split = key.split(' ')[0];
        if (teams[split]) {
          if(!teamsPlayedFor[split])
            teamsPlayedFor[split] = teams[split];
        }
      }
    }
  }
  
  let headshot = isPlayer ?players[topPlayer]["Headshot"] : "https://lh3.googleusercontent.com/d/17i8-h8BjwSx1Jjt9zHl9RxXokGI1pqHJ";
  
  let teamsString = "";
  
  for(let value of Object.values(teamsPlayedFor)){
    if(!teamsString)
      teamsString = value["Abbreviation"];
    else
      teamsString += `, ${value["Abbreviation"]}`;
  }
  
  
  let div = document.createElement("div");
  div.className = "tablePadding";
  let playerTable = document.createElement("table");
  playerTable.className = "playerTable";
  
  let thead = document.createElement("thead");
  let tr = document.createElement("tr");
  tr.className = "hed1";
  let th = document.createElement("th");
  th.colSpan = 2;
  th.textContent = `${globalYear} Jay Cutler Award`;
  tr.appendChild(th);
  thead.appendChild(tr);
  
  tr = document.createElement("tr");
  tr.className = "hed2";
  
  
  th = document.createElement("th");
  th.className = "jname";
  th.textContent = "Name";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "";
  th.textContent = "";
  tr.appendChild(th);
  
  thead.appendChild(tr);
  playerTable.appendChild(thead);
  
  let tbody = document.createElement("tbody");
  
  tr = document.createElement("tr");
  let td = document.createElement("td");
  td.className = "jname";
  td.innerHTML = `<span><img class='logo' src='${headshot}' alt='player headshot'/>${topPlayer}&nbsp;<span class='short'>${teamsString}</span></span>`;
  tr.appendChild(td);
  
  td = document.createElement("td");
  td.className = "jblurb";
  td.textContent = votes[topPlayer]["blurb"];
  tr.appendChild(td);
   
  tbody.appendChild(tr);
  playerTable.appendChild(tbody);
  div.appendChild(playerTable);
  
  let f = document.getElementById("left");
  
  f.appendChild(div);
}
async function getBakerData(year) {
  const awardName = "Baker Mayfield Award";
  const id = "19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA"
  const query = encodeURIComponent(`SELECT * WHERE B = '${awardName}' AND C = ${year}`);

  let votes = await googleJsonToObj(query, id);
  
  const players = {};
  let topPlayer;
  let topScore = 0;
  
  for (const row of Object.values(votes)) {

    let playerName;
    let score = 0;

    playerName = row["name"];
    if (!players[playerName]) {
      players[playerName] = {
        "name": playerName,
        "score": 0
      };
    }
    score = row["vote value"];
    players[playerName].score += score;
    if (players[playerName].score > topScore) {
      topPlayer = playerName;
      topScore = players[playerName].score;
    }
  }
  
  return players;
}
async function insertBakerTable(votes){
  
  let draft;
  loading(`Loading Auction Draft picks...`, "loading");
  
  let bakers = Object.values(votes);
  
  let id = '19heyNbqTXKXR7pYh8mB0PShnIcjp9AFRRXOR2ppRmaY';
  let query = `SELECT D,I WHERE C = ${globalYear} AND (H = 'Auction' OR H = 'Keeper' OR H = 'Rookie') AND (`;
  let i = 0;
  
  for(let baker of bakers){
     if(i)
      query += ` OR I = '${baker["name"]}'`;
    else
      query += ` I = '${baker["name"]}'`;
    i++;
  }
  query += ` )`;
  
  try{
    draft = await googleJsonToObj(query, id,0,1,"I");
    loading(`Loaded Auction Draft picks!`, "loading");
  } catch(error){
    loading(`Error: ${error}`, "loading", false, true);
  }
  
  let div = document.createElement("div");
  div.className = "tablePadding";
  let playerTable = document.createElement("table");
  playerTable.className = "playerTable";
  
  let thead = document.createElement("thead");
  let tr = document.createElement("tr");
  tr.className = "hed1";
  let th = document.createElement("th");
  th.colSpan = 7;
  th.textContent = `${globalYear} Baker Mayfield Award (Draft Dud)`;
  tr.appendChild(th);
  thead.appendChild(tr);
  
  tr = document.createElement("tr");
  tr.className = "hed2";
  th = document.createElement("th");
  th.className = "pos";
  th.textContent = "POS";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "name";
  th.textContent = "Name";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "score";
  th.textContent = "Points";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "starts";
  th.textContent = "Starts";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "avg";
  th.textContent = "Avg";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "rank";
  th.textContent = "Rank";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "posrank";
  th.textContent = "PosRank";
  tr.appendChild(th);
  
  thead.appendChild(tr);
  playerTable.appendChild(thead);
  
  let tbody = document.createElement("tbody");
  
  i = 0;
  
  for(let baker of bakers){
    let pos = players[baker["name"]]["Position"];
  let headshot = players[baker["name"]]["Headshot"];
    
    let teamsString = teams[draft[baker["name"]]["party a"]]["Abbreviation"];
    
    let topPlayer = baker["name"];
    
    tr = document.createElement("tr");
    if(i%2)
      tr.className = "alt";
    let td = document.createElement("td");
    td.className = "pos";
    td.textContent = pos;
    tr.appendChild(td);

    td = document.createElement("td");
    td.className = "name";
    td.innerHTML = `<span><img class='logo' src='${headshot}' alt='player headshot'/>${topPlayer}&nbsp;<span class='short'>${teamsString}</span></span>`;
    tr.appendChild(td);

    td = document.createElement("td");
    td.className = "score";
    td.textContent = scores[topPlayer][`Points`];
    tr.appendChild(td);

    td = document.createElement("td");
    td.className = "starts";
    td.textContent = scores[topPlayer][`Starts`];
    tr.appendChild(td);

    td = document.createElement("td");
    td.className = "avg";
    td.textContent = scores[topPlayer][`Avg`];
    tr.appendChild(td);

    td = document.createElement("td");
    td.className = "rank";
    td.textContent = scores[topPlayer][`Rank`];
    tr.appendChild(td);

    td = document.createElement("td");
    td.className = "posrank";
    td.textContent = scores[topPlayer][`PosRank`];
    tr.appendChild(td);

    tbody.appendChild(tr);
    i++;
  }
  playerTable.appendChild(tbody);
  div.appendChild(playerTable);
  
  let f = document.getElementById("left");
  
  f.appendChild(div);
}
function parseOwnershipHistory(year, string){
  
  var teamStrings = string.split("|");
  
  for(var thing of teamStrings){
    let team = thing.split(":")[0];
    thing = thing.split(":")[1];
        
    var startEnd = thing.split(",");

    var regexWeek = /w(\d+)/;
    var regexYear = /s(\d+)/;

    startYear = regexYear.exec(startEnd[0])[1];
    if(startEnd[1]){
      endYear = regexYear.exec(startEnd[1])[1];
    }

    //if year is not before first year and there is no end date then it must be current team
    if(!(year - startYear < 0) && !startEnd[1]) return team;

    //if year is after last year
   if(!(year - startYear < 0) && !(endYear - year)) return team;
    
  }

}
async function insertTeamBudgets(year){
  let transactions;
  try {
  loading("Loading Transactions...","loading");
  transactions = await googleJsonToObj(`SELECT * WHERE C <= ${year}`,"19heyNbqTXKXR7pYh8mB0PShnIcjp9AFRRXOR2ppRmaY");
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Transactions!","loading");
  
  let diva = standings["diva"] ? standings["diva"].split('|') : "";
  let divb = standings["divb"] ? standings["divb"].split('|') : "";
  
  let yearTeams = [...diva, ...divb];
  
  let perRow = 4;
  
  let div = document.createElement("div");
  let playerTable = document.createElement("table");
  div.className = "tablePadding";
  playerTable.className = "playerTable shrink";
  
  let thead = document.createElement("thead");
  let tr = document.createElement("tr");
  tr.className = "hed1";
  let th = document.createElement("th");
  th.colSpan = yearTeams.length < 4 ? yearTeams.length * 2 : 8;
  th.textContent = "Team Budgets";
  
  tr.appendChild(th);
  thead.appendChild(tr);
  playerTable.appendChild(thead);
  let i = 0;
  let n = 0;
  let td;
  let tbody = document.createElement("tbody");
  for(let shortCode of yearTeams){
    let team = teams[shortCode]["Name"];
    let cash = getTeamCash(team, transactions, year);
  
    if(!(i % perRow)){
      if(i > 0){
        tbody.appendChild(tr);
        n += 1;
      }
      tr = document.createElement("tr");
    }
    td = document.createElement("td");
    if((i%2)-n)
      td.className = "alt";
    td.textContent = team;
    tr.appendChild(td);
    td = document.createElement("td");
    if((i%2)-n)
      td.className = "alt";
    td.textContent = `$${cash}`;
    tr.appendChild(td);
    i++;
  }
  while((i % perRow)){
    td = document.createElement("td");
    td.textContent = "";
    tr.appendChild(td);
    td = document.createElement("td");
    td.textContent = "";
    tr.appendChild(td);
    i++
  }
  tbody.appendChild(tr);
  playerTable.appendChild(tbody);
  div.appendChild(playerTable);
  let e = document.getElementById("left");
  e.appendChild(div);
}
function getTeamCash(team, transactions, year){
  
  let cash = 0;
  
  for(let row of Object.values(transactions)){
    let teamA = row["party a"] ? row["party a"] : null;
    let teamB = row["party b"] ? row["party b"] : null;
    let cashA = row["party a cash"] ? row["party a cash"] : 0;
    let cashB = row["party b cash"] ? row["party b cash"] : 0;
    if(teamA == team){
      cash += cashB;
      cash -= cashA
    }
    if(teamB == team){
      cash += cashA;
      cash -= cashB;
    }
  }
  return cash;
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
function intToRoman(num) {
  const values = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
  const numerals = ["M", "CM", "D", "CD", "C", "XC", "L", "XL", "X", "IX", "V", "IV", "I"];

  let result = "";

  for (let i = 0; i < values.length; i++) {
    while (num >= values[i])   
 {
      num -= values[i];
      result += numerals[i];
    }
  }

  return result;
}
function insertTopScorers(year){
  
  const topScorers = {};
  let i = 0;
  for(let player of Object.values(scores)){
    for(let key of Object.keys(player)){
      let split = key.split(' ');
      if(split[1] == "Points"){
        
        topScorers[i] = { 
          "Name" : player["Player Name"],
          "POS" : player["POS"],
        "Team" : split[0],
          "Points" : player[`${split[0]} Points`],
          "Starts" : player[`${split[0]} Starts`],
          "Avg" : player[`${split[0]} Avg`]
        };       
        i++;
      }
    }
  }
  
  let sorted = sortObject(topScorers, "Points");
  let div = document.createElement("div");
  div.className = "tablePadding";
  let playerTable = document.createElement("table");
  playerTable.className = "playerTable";
  
  let thead = document.createElement("thead");
  let tr = document.createElement("tr");
  tr.className = "hed1";
  let th = document.createElement("th");
  th.colSpan = 6;
  th.textContent = `${year} Top Scorers`;
  tr.appendChild(th);
  thead.appendChild(tr);
  
  tr = document.createElement("tr");
  tr.className = "hed2";
  
  th = document.createElement("th");
  th.className = "rank";
  th.textContent = "Rank";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "pos";
  th.textContent = "POS";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "name";
  th.textContent = "Name";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "score";
  th.textContent = "Points";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "starts";
  th.textContent = "Starts";
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.className = "avg";
  th.textContent = "Avg";
  tr.appendChild(th);
  
  thead.appendChild(tr);
  playerTable.appendChild(thead);
  
  let tbody = document.createElement("tbody");
  let td;
  
  i = 1;
  let lastPoints,lastRank = 0;
  
  for(let player of Object.values(sorted)){
    if(i > 20 || (i > 20 && parseInt(player["Points"]) < 100)){
      break;
    }
    tr = document.createElement("tr");
    if(i%2 != 1)
      tr.className = "alt";
    
    td = document.createElement("td");
    td.className = "rank";
    td.textContent = player["Points"] == lastPoints ? lastRank : i;
    tr.appendChild(td);
    
    td = document.createElement("td");
    td.className = "pos";
    td.textContent = player["POS"];
    tr.appendChild(td);
    
    td = document.createElement("td");
    td.className = "name";
    td.innerHTML = `<span><img class='logo' src='${players[player["Name"]]["Headshot"]}' alt='player headshot'/>${player["Name"]}&nbsp;<span class='short'>${player["Team"]}</span></span>`;
    tr.appendChild(td);
    
    td = document.createElement("td");
    td.className = "score";
    td.textContent = player["Points"];
    tr.appendChild(td);
    
    td = document.createElement("td");
    td.className = "starts";
    td.textContent = player["Starts"];
    tr.appendChild(td);
    
    td = document.createElement("td");
    td.className = "avg";
    td.textContent = player["Avg"];
    tr.appendChild(td);
    
    lastPoints = player["Points"];
    lastRank = i;
    i++;
    tbody.appendChild(tr);
  }
  playerTable.appendChild(tbody);
  div.appendChild(playerTable)
  let e = document.getElementById("right");
  e.appendChild(div);
}
window.addEventListener('resize', onResize);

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
    else if(th.innerHTML.indexOf('Rank') > -1){
      th.innerHTML = 'Rnk';
    }
      else if(th.innerHTML.indexOf('Points') > -1){
      th.innerHTML = 'Pts';
    }
      else if(th.innerHTML.indexOf('Starts') > -1){
      th.innerHTML = 'Sts';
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
    } else if(th.innerHTML.indexOf('Pts') > -1){
      th.innerHTML = 'Points';
    }
    else if(th.innerHTML.indexOf('Sts') > -1){
      th.innerHTML = 'Starts';
    }
    else if(th.innerHTML.indexOf('Rnk') > -1){
      th.innerHTML = 'Rank';
    }
  });
  }
}
function updateHeadline(year) {
  const e = document.getElementById("headline");
  e.innerHTML = year;

  const f = document.getElementsByClassName("tab");

  
  const g = document.getElementById("blah");
//  g.textContent = blurb;
  
  for (let a of f) {
    a.href += `/${year}`;
  }
}
function sortObject(obj, sortKey) {
  let i = 0;
  array = Object.values(obj).sort((a, b) => {
    let aScore = a[sortKey] ? a[sortKey] : 0; let bScore = b[sortKey] ? b[sortKey] : 0;
    if(isNaN(aScore)) return -1; if(isNaN(bScore)) return -1;
    return parseInt(bScore) - parseInt(aScore);
  });
  let sortedObj = {};
  for(row of array){
    sortedObj[i] = row;
    i++;
  }
  return sortedObj;
}
function getValueBetween(str, startStr, endStr) {
  const startIndex = str.indexOf(startStr) + startStr.length;
  const endIndex = str.indexOf(endStr, startIndex);
  if (startIndex !== -1 && endIndex !== -1) {
    return str.substring(startIndex, endIndex);
  } else {
    return ""; // Or return null or any other indication of not found
  }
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
  
  let final = document.getElementById("final");
  final.innerHTML = "";
  
  let left = document.getElementById("left");
  left.innerHTML = "";
  
  let right = document.getElementById("right");
  right.innerHTML = "";
  
  let overview = document.getElementById("overview");
  overview.classList.add("hidden");
  
  loading("Loading Scores...", "loading");
  
  try{
    scores = await googleJsonToObj("SELECT *", seasons[globalYear]["ID"],0,1,"B");
    
    loading("Loaded Scores!", "loading");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  loading("Loading Standings...", "loading");
          
  try {
    standings = await googleJsonToObjStats("SELECT A,B", seasons[globalYear]["ID"],seasons[globalYear]["Standings GID"]);
    loading("Loaded Standings!", "loading");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  updateHeadline(year);
  
  let playoffs;
  try {
    loading("Loading Playoff Games...", "loading");
    playoffs = await getPlayoffGamesFinals(year);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Playoff Games!", "loading");
  
  let game = playoffs.filter((game) => game.week == 1 && game.year == year);
  
  
if(playoffs[0]){
    try {
     loading(`Loading Championship...`, "loading");
     insertPlayoffFinals(game);
   } catch (error) {
     loading(`Error loading object: ${error}`, "loading", false, true);
   }
} else {
  let games;
  try {
    loading("Loading Games...", "loading");
    games = await getGamesFinals(year);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Games!", "loading");
  let week = Math.max(...games.map(obj => obj.week));
  
  let game = games.filter((game) => game.week == week && game.year == year);
  
  insertFinals(game, `Week ${week}`);
}
  let flag = true;
  
  
  
  loading(`Loading MVP Votes...`, "loading");
  let votes;
  try {
    votes = await getMVPData(year);
    loading(`Loaded MVP Votes...`, "loading");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
 
  if(Object.keys(votes).length > 0){
    insertMVPTable(votes["topPlayer"]);
    flag = false;
  }
  
  loading(`Loading Owner of the Year Votes...`, "loading");
  
  try {
    votes = await getOttYData(year);
    loading(`Loaded Owner Votes...`, "loading");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  if(Object.keys(votes).length > 0){
    
    try {
    await insertOttyTable(votes["topPlayer"]);
    } catch(error){
      loading(`Error loading object: ${error}`, "loading", false, true);
    }
    
   flag = false;
  }
  
  loading(`Loading Baker Mayfield Votes...`, "loading");
  
  try {
    votes = await getBakerData(year);
    loading(`Loaded Baker Mayfield Votes...`, "loading");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
 
  if(Object.keys(votes).length > 0){
    await insertBakerTable(votes);
    flag = false;
  }
  
   loading(`Loading Jay Cutler Votes...`, "loading");
  
  try {
    votes = await getJayCutlerData(year);
    loading(`Loaded Jay Cutler Votes!`, "loading");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
 
  if(Object.keys(votes).length > 0){
    insertJayCutlerTable(votes["topPlayer"],votes);
    flag = false;
  }
  
  if(flag){
    try {
      await insertTeamBudgets(year);
    } catch(error){
      loading(`Error loading object: ${error}`, "loading", false, true);
    }
  }
  
  loading(`Building Top Scorers List...`, "loading");
  try{
    insertTopScorers(year);
    loading(`Created Top Scorers List!`, "loading");
  } catch(error) {
    loading(`Error: ${error}`, "loading", false, true);
  }
  
  loading(`Loading ${year} Standings...`, "loading");
  buildTable(standings);
  
  loading("Done!", "loading", false);
  let e = document.getElementById('overview');
  e.classList.remove("hidden");
  
  onResize();
  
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
async function go(){
  
  while(!players || !teams || !seasons || !scores || !standings)
  await new Promise(resolve => setTimeout(resolve, 100));
  
  let year = globalYear;
  
  updateHeadline(year);
  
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
    
  let playoffs;
  try {
    loading("Loading Playoff Games...", "loading");
    playoffs = await getPlayoffGamesFinals(year);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Playoff Games!", "loading");
  
  let game = playoffs.filter((game) => game.week == 1 && game.year == year);
  
  
if(playoffs[0]){
    try {
     loading(`Loading Championship...`, "loading");
     insertPlayoffFinals(game);
   } catch (error) {
     loading(`Error loading object: ${error}`, "loading", false, true);
   }
} else {
  let games;
  try {
    loading("Loading Games...", "loading");
    games = await getGamesFinals(year);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Games!", "loading");
  let week = Math.max(...games.map(obj => obj.week));
  
  let game = games.filter((game) => game.week == week && game.year == year);
  
  insertFinals(game, `Week ${week}`);
}
  let flag = true;
  
  
  
  loading(`Loading MVP Votes...`, "loading");
  let votes;
  try {
    votes = await getMVPData(year);
    loading(`Loaded MVP Votes...`, "loading");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
 
  if(Object.keys(votes).length > 0){
    insertMVPTable(votes["topPlayer"]);
    flag = false;
  }
  
  loading(`Loading Owner of the Year Votes...`, "loading");
  
  try {
    votes = await getOttYData(year);
    loading(`Loaded Owner Votes...`, "loading");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  if(Object.keys(votes).length > 0){
    
    try {
    await insertOttyTable(votes["topPlayer"]);
    } catch(error){
      loading(`Error loading object: ${error}`, "loading", false, true);
    }
    
   flag = false;
  }
  
  loading(`Loading Baker Mayfield Votes...`, "loading");
  
  try {
    votes = await getBakerData(year);
    loading(`Loaded Baker Mayfield Votes...`, "loading");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
 
  if(Object.keys(votes).length > 0){
    await insertBakerTable(votes);
    flag = false;
  }
  
   loading(`Loading Jay Cutler Votes...`, "loading");
  
  try {
    votes = await getJayCutlerData(year);
    loading(`Loaded Jay Cutler Votes!`, "loading");
  } catch(error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
 
  if(Object.keys(votes).length > 0){
    insertJayCutlerTable(votes["topPlayer"],votes);
    flag = false;
  }
  
  if(flag){
    try {
      await insertTeamBudgets(year);
    } catch(error){
      loading(`Error loading object: ${error}`, "loading", false, true);
    }
  }
  
  loading(`Building Top Scorers List...`, "loading");
  try{
    insertTopScorers(year);
    loading(`Created Top Scorers List!`, "loading");
  } catch(error) {
    loading(`Error: ${error}`, "loading", false, true);
  }
  
  loading(`Loading ${year} Standings...`, "loading");
  buildTable(standings);
  
  loading("Done!", "loading", false);
  let e = document.getElementById('overview');
  e.classList.remove("hidden");
  
  onResize();
}
go();