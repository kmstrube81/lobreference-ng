let globalError = false;
loading("Loading Content", "loading");

let teams;
loading("Loading Teams...", "loading");
googleJsonToObj("SELECT *", "1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY")
  .then((data) => {
    teams = data;
    teams["Knuckleheads"] = {"Logo" : "https://lh3.googleusercontent.com/d/17i8-h8BjwSx1Jjt9zHl9RxXokGI1pqHJ"};
    teams["Boneheads"] = {"Logo" : "https://lh3.googleusercontent.com/d/17i8-h8BjwSx1Jjt9zHl9RxXokGI1pqHJ"};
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
var globalYear;
loading("Loading Seasons...", "loading");
googleJsonToObj("SELECT *", "1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4")
  .then((data) => {
    seasons = data;
    loading("Loaded Seasons!", "loading");

    globalYear = getMaxIndex(seasons);

    loading("Loading Standings...", "loading");
    googleJsonToObjStats(
      "SELECT A,B",
      seasons[globalYear]["ID"],
      seasons[globalYear]["Standings GID"]
    )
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
      e.classList.add("hidden");
    }
  }
}
async function getGamesFinals(year) {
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
function insertFinals(games, gameid) {
  let html = "";
  
  let e = document.getElementById("boxscores");
  
  let type = "1";
  let title = "Championship";
  
  html += getScoreBugHTML(gameid, games, type, title);
  
  type = "2";
  title = "Wild Card";
  
  html += getScoreBugHTML(gameid, games, type, title);
  
  type = "3";
  title = "Third Place";
  
  html += getScoreBugHTML(gameid, games, type, title);
  
  type = "5";
  title = "Fifth Place";
  
  html += getScoreBugHTML(gameid, games, type, title);
  
  type = "6";
  title = "Consolation Semi-Final";
  
  html += getScoreBugHTML(gameid, games, type, title);
  
  type = "7";
  title = "Seventh Place";
  
  html += getScoreBugHTML(gameid, games, type, title);
  
  type = "0";
  title = "Pro Bowl";
  
  html += getScoreBugHTML(gameid, games, type, title);
  
  loading("Done!","loading",false);
  
  e.innerHTML = html;
  
}
function getScoreBugHTML(gameid, games, week, title){
  
  let html = "";
  let active = "";
  let awayClass = "";
  let homeClass = "";
  
  let champGames =  games.filter((game) => {
    return game.week === week
  });
  
  if(champGames.length == 1){
    let game = champGames[0];
    
    if (game.gameid === gameid) active = "-active";
    else active = "";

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
  }" alt="Away Team Logo" /><span>${game.awaySeed}. ${game.awayTeam}</span></li>`;
    html += `<li class="home-team ${homeClass}"> <img class="logo" src="${
    teams[game.homeTeam]["Logo"]
  }" alt="Away Team Logo" /><span>${game.homeSeed}. ${game.homeTeam}</span></li>`;
    html += `</ul>`;
    html += `<ul class="team-scores">`;
    html += `<li class="away-score ${awayClass}">${game.awayScore}</li>`;
    html += `<li class="home-score ${homeClass}">${game.homeScore}</li>`;
    html += `</ul>`;
    html += `</div>`;
    html += `<div class="right-side"><button gameid="${game.gameid}" class="boxscore${active}" week="${game.week}" year="${game.year}" awayTeam="${game.awayTeam}" homeTeam="${game.homeTeam}" onClick="showBoxScore(this)">Box Score</button></div>`;
    html += `</div>`;
    html += `</div>`;
    
  } else if(champGames.length > 1){
    let game = {};
          
    game.awayTeam = champGames[0].awayTeam;
    game.homeTeam = champGames[0].homeTeam;
    game.awayTeam2 = champGames[1].awayTeam;
    game.homeTeam2 = champGames[1].homeTeam;
    game.awaySeed = champGames[0].awaySeed;
    game.homeSeed = champGames[0].homeSeed;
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

      if (game.gameid === gameid)
        active = "-active";
      else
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
    }" alt="Away Team Logo" /><span>${game.awaySeed}. ${game.awayTeam}</span></li>`;
      html += `<li class="home-team ${homeClass}"> <img class="logo" src="${
      teams[game.homeTeam]["Logo"]
    }" alt="Away Team Logo" /><span>${game.homeSeed}. ${game.homeTeam}</span></li>`;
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
      html += `<div class="right-side"><button gameid="${game.gameid}" class="boxscore${active}" week="${game.week}" year="${game.year}" awayTeam="${game.awayTeam}" homeTeam="${game.homeTeam}" onClick="showBoxScore(this)">Box Score</button></div>`;
      html += `</div>`;
      html += `</div>`;
    } else {
      let game = champGames[0];

      if (game.gameid === gameid) active = "-active";
      else active = "";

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
    }" alt="Away Team Logo" /><span>${game.awaySeed}. ${game.awayTeam}</span></li>`;
      html += `<li class="home-team ${homeClass}"> <img class="logo" src="${
      teams[game.homeTeam]["Logo"]
    }" alt="Away Team Logo" /><span>${game.homeSeed}. ${game.homeTeam}</span></li>`;
      html += `</ul>`;
      html += `<ul class="team-scores">`;
      html += `<li class="away-score ${awayClass}">${game.awayScore}</li>`;
      html += `<li class="home-score ${homeClass}">${game.homeScore}</li>`;
      html += `</ul>`;
      html += `</div>`;
      html += `<div class="right-side"><button gameid="${game.gameid}" class="boxscore${active}" week="${game.week}" year="${game.year}" awayTeam="${game.awayTeam}" homeTeam="${game.homeTeam}" onClick="showBoxScore(this)">Box Score</button></div>`;
      html += `</div>`;
      html += `</div>`;
      
      game = champGames[1];
    
      if (game.gameid === gameid) active = "-active";
      else active = "";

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
    }" alt="Away Team Logo" /><span>${game.awaySeed}. ${game.awayTeam}</span></li>`;
      html += `<li class="home-team ${homeClass}"> <img class="logo" src="${
      teams[game.homeTeam]["Logo"]
    }" alt="Away Team Logo" /><span>${game.homeSeed}. ${game.homeTeam}</span></li>`;
      html += `</ul>`;
      html += `<ul class="team-scores">`;
      html += `<li class="away-score ${awayClass}">${game.awayScore}</li>`;
      html += `<li class="home-score ${homeClass}">${game.homeScore}</li>`;
      html += `</ul>`;
      html += `</div>`;
      html += `<div class="right-side"><button gameid="${game.gameid}" class="boxscore${active}" week="${game.week}" year="${game.year}" awayTeam="${game.awayTeam}" homeTeam="${game.homeTeam}" onClick="showBoxScore(this)">Box Score</button></div>`;
      html += `</div>`;
      html += `</div>`;
    }
  }
  return html;
}
async function buildBoxScore(week, year, AT, HT){
  
  document.getElementById("currGame").classList.add("hidden");

  const id = "1Kg8lIOO26g6onbiObGNFudKLWzmNYUtiEYQ72rw1yts";

  const query = encodeURIComponent(`SELECT * WHERE B = "${week}" AND C = ${year} AND D = "${AT}" AND E = "${HT}"`);

  let rows;
  try {
    loading("Loading Boxscore Entries...", "loading-boxscore");
    rows = await googleJsonToObj(query, id,0,1,"J");
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  let newgameid = 0;
  let oldgameid = 0;
  const boxScores = {};
  let awayTeam = {};
  let homeTeam = {};

  for (let row of Object.values(rows)) {
    let gameID = row["Game ID"];
    if(!boxScores[gameID]){
      boxScores[gameID] = { "awayTeam" : {},
                                "homeTeam" : {} };
    }
    boxScores[gameID].awayTeam.gameid = row["Game ID"];
    boxScores[gameID].homeTeam.gameid = row["Game ID"];
    
    boxScores[gameID].awayTeam.week = row["Type"];
    boxScores[gameID].homeTeam.week = row["Type"];
    boxScores[gameID].awayTeam.year = row["Year"];
    boxScores[gameID].homeTeam.year = row["Year"];
    boxScores[gameID].awayTeam.name = row["Away Team"];
    boxScores[gameID].homeTeam.name = row["Home Team"];
    switch (row["Position"]) {
      case "awayqb":
        boxScores[gameID].awayTeam.QB = row["Player Name"];
        boxScores[gameID].awayTeam.QBscore = row["Points"];
        boxScores[gameID].awayTeam.QBpos = row["Player Position"];
        break;
      case "awayrb":
        boxScores[gameID].awayTeam.RB = row["Player Name"];
        boxScores[gameID].awayTeam.RBscore = row["Points"];
        boxScores[gameID].awayTeam.RBpos = row["Player Position"];
        break;
      case "awaywr1":
        boxScores[gameID].awayTeam.WR1 = row["Player Name"];
        boxScores[gameID].awayTeam.WR1score = row["Points"];
        boxScores[gameID].awayTeam.WR1pos = row["Player Position"];
        break;
      case "awaywr2":
        boxScores[gameID].awayTeam.WR2 = row["Player Name"];
        boxScores[gameID].awayTeam.WR2score = row["Points"];
        boxScores[gameID].awayTeam.WR2pos = row["Player Position"];
        break;
      case "awayte":
        boxScores[gameID].awayTeam.TE = row["Player Name"];
        boxScores[gameID].awayTeam.TEscore = row["Points"];
        boxScores[gameID].awayTeam.TEpos = row["Player Position"];
        break;
      case "awayflex1":
        boxScores[gameID].awayTeam.FLEX1 = row["Player Name"];
        boxScores[gameID].awayTeam.FLEX1score = row["Points"];
        boxScores[gameID].awayTeam.FLEX1pos = row["Player Position"];
        break;
      case "awayflex2":
        boxScores[gameID].awayTeam.FLEX2 = row["Player Name"];
        boxScores[gameID].awayTeam.FLEX2score = row["Points"];
        boxScores[gameID].awayTeam.FLEX2pos = row["Player Position"];
      case "awaydst":
        boxScores[gameID].awayTeam.DST = row["Player Name"];
        boxScores[gameID].awayTeam.DSTscore = row["Points"];
        boxScores[gameID].awayTeam.DSTpos = row["Player Position"];
        break;
      case "awayk":
        boxScores[gameID].awayTeam.K = row["Player Name"];
        boxScores[gameID].awayTeam.Kscore = row["Points"];
        boxScores[gameID].awayTeam.Kpos = row["Player Position"];
        break;
      case "homeqb":
        boxScores[gameID].homeTeam.QB = row["Player Name"];
        boxScores[gameID].homeTeam.QBscore = row["Points"];
        boxScores[gameID].homeTeam.QBpos = row["Player Position"];
        break;
      case "homerb":
        boxScores[gameID].homeTeam.RB = row["Player Name"];
        boxScores[gameID].homeTeam.RBscore = row["Points"];
        boxScores[gameID].homeTeam.RBpos = row["Player Position"];
        break;
      case "homewr1":
        boxScores[gameID].homeTeam.WR1 = row["Player Name"];
        boxScores[gameID].homeTeam.WR1score = row["Points"];
        boxScores[gameID].homeTeam.WR1pos = row["Player Position"];
        break;
      case "homewr2":
        boxScores[gameID].homeTeam.WR2 = row["Player Name"];
        boxScores[gameID].homeTeam.WR2score = row["Points"];
        boxScores[gameID].homeTeam.WR2pos = row["Player Position"];
        break;
      case "homete":
        boxScores[gameID].homeTeam.TE = row["Player Name"];
        boxScores[gameID].homeTeam.TEscore = row["Points"];
        boxScores[gameID].homeTeam.TEpos = row["Player Position"];
        break;
      case "homeflex1":
        boxScores[gameID].homeTeam.FLEX1 = row["Player Name"];
        boxScores[gameID].homeTeam.FLEX1score = row["Points"];
        boxScores[gameID].homeTeam.FLEX1pos = row["Player Position"];
        break;
      case "homeflex2":
        boxScores[gameID].homeTeam.FLEX2 = row["Player Name"];
        boxScores[gameID].homeTeam.FLEX2score = row["Points"];
        boxScores[gameID].homeTeam.FLEX2pos = row["Player Position"];
        break;
      case "homedst":
        boxScores[gameID].homeTeam.DST = row["Player Name"];
        boxScores[gameID].homeTeam.DSTscore = row["Points"];
        boxScores[gameID].homeTeam.DSTpos = row["Player Position"];
        break;
      case "homek":
        boxScores[gameID].homeTeam.K = row["Player Name"];
        boxScores[gameID].homeTeam.Kscore = row["Points"];
        boxScores[gameID].homeTeam.Kpos = row["Player Position"];
        break;
    }
  }
  
  loading("Loaded Boxscore!", "loading-boxscore");
  return boxScores;
}
function insertBoxScore(games, finals){
 
  if(games.length == 1){
    
    let awayScore = finals[0].awayScore;
    let homeScore = finals[0].homeScore;
    let awayTeam = finals[0].awayTeam;
    let homeTeam = finals[0].homeTeam;
    let slots = new Array("QB","RB","WR1","WR2","TE", "FLEX1", "FLEX2","DST","K");
    
    const left = document.getElementById("leftside");
    left.innerHTML = "";
    let awayTable = document.createElement("table");
    awayTable.className = "bsawayteam";
    let tr = document.createElement("tr");
    tr.className = "bsaway-team";
  
    let td = document.createElement("td");
    td.innerHTML = `<img class="bslogo" src="${teams[awayTeam]["Logo"]}" alt="Away Team Logo" /><span>${awayTeam}</span>`;
    td.colSpan = 2;
    td.className = "bsawayteam-teaminfo";
    
    if (awayScore <= homeScore) {
     tr.classList.add("losing");
    } 
    tr.appendChild(td);
    
    td = document.createElement("td");
    td.innerHTML = awayScore;
    td.className = "bsaway-score bsawayteam-scores";
    tr.appendChild(td);
    
    awayTable.appendChild(tr);

    let i = 1;
    
    for( let slot of slots ){
      tr = document.createElement("tr");
      if(i%2)
        tr.classList.add("alt");
      td = document.createElement("td");
      td.innerHTML = slot;
      td.className = "slot";
      
      tr.appendChild(td);
      
      td = document.createElement("td");
      td.className = "bsawayteam-info";
      td.innerHTML = `<img class="bslogo" src="${players[games[0]['awayTeam'][slot]]['Headshot']}" alt="Away Team Logo" /><span class="playername">${games[0]["awayTeam"][slot]}</span><span class="pos">, ${games[0]["awayTeam"][`${slot}pos`]}</span>`;
      
      tr.appendChild(td);
      
      td = document.createElement("td");
      td.className = "bsawayteam-scores";
      td.innerHTML = games[0]["awayTeam"][`${slot}score`];
      tr.appendChild(td);
      
      awayTable.appendChild(tr);
      i++;
    }
    
    left.appendChild(awayTable);

    const right = document.getElementById("rightside");
    right.innerHTML = "";
    
    let homeTable = document.createElement("table");
    homeTable.className = "bshometeam";
    
    tr = document.createElement("tr");
    td = document.createElement("td");  
    tr.className = "bshome-team";
    
    td.innerHTML = homeScore;
    td.className = "bshome-score bshometeam-scores";
    tr.appendChild(td);
    
    td = document.createElement("td");
    td.className = "bshometeam-teaminfo";
    if( awayScore > homeScore){
      tr.classList.add("losing");
    }
    
    td.innerHTML = `<span>${homeTeam}</span><img class="bslogo" src="${teams[homeTeam]["Logo"]}" alt="Away Team Logo" />`;
    td.colSpan = 2;
    tr.appendChild(td);
    
    homeTable.appendChild(tr);
    
    i = 1;
    
    for( let slot of slots ){
      tr = document.createElement("tr");
      if(i%2)
        tr.classList.add("alt");
      
      td = document.createElement("td");
      td.className = "bshometeam-scores";
      td.innerHTML = games[0]["homeTeam"][`${slot}score`];
      tr.appendChild(td);
      
      td = document.createElement("td");
      td.className = "bshometeam-info";
      td.innerHTML = `<span class="pos">${games[0]["homeTeam"][`${slot}pos`]},&nbsp;</span><span class="playername">${games[0]["homeTeam"][slot]}</span><img class="bslogo" src="${players[games[0]['homeTeam'][slot]]['Headshot']}" alt="Home Team Logo" />`;
      
      tr.appendChild(td);
      
      
      td = document.createElement("td");
      td.innerHTML = slot;
      td.className = "slot";
      
      tr.appendChild(td);
      
      homeTable.appendChild(tr);
      i++;
    }
    tr = document.createElement("tr");
    td = document.createElement("td");
    td.innerHTML = finals[0].hfa;
    td.className = "bshometeam-scores hfa";
    tr.appendChild(td)

    td = document.createElement("td");
    td.innerHTML = "HFA";
    td.className = "bshometeam-info hfa";
    td.colSpan = 2;
    tr.appendChild(td);
    homeTable.appendChild(tr);
    right.appendChild(homeTable);
   
    loading("Done!","loading-boxscore", false);
    document.getElementById("currGame").classList.remove("hidden");
  } else if(games.length > 1) {
    
    let awayScore = finals[0].awayScore + finals[1].awayScore;
    let homeScore = finals[0].homeScore + finals[1].homeScore;
    let awayTeam = finals[0].awayTeam;
    let homeTeam = finals[0].homeTeam;
    
    let slots = new Array("QB","RB","WR1","WR2","TE", "FLEX1", "FLEX2","DST","K");
    
    let spaces = {};
    spaces["QB"] = false;
    spaces["RB"] = false;
    spaces["WR1"] = false;
    spaces["WR2"] = false;
    spaces["TE"] = false;
    spaces["FLEX1"] = false;
    spaces["FLEX2"] = false;
    spaces["DST"] = false;
    spaces["K"] = false;

    for(let slot of slots){
      spaces[slot] = games[0]["awayTeam"][slot] != games[1]["awayTeam"][slot] ? true : false;
      spaces[slot] = spaces[slot] || games[0]["homeTeam"][slot] != games[1]["homeTeam"][slot] ? true : false;
    }
    
    const left = document.getElementById("leftside");
    left.innerHTML = "";
    let awayTable = document.createElement("table");
    awayTable.className = "bsawayteam";
    let tr = document.createElement("tr");
    tr.className = "bsaway-team";
  
    let td = document.createElement("td");
    td.innerHTML = `<img class="bslogo" src="${teams[awayTeam]["Logo"]}" alt="Away Team Logo" /><span>${awayTeam}</span>`;
    td.colSpan = 2;
    td.className = "bsawayteam-teaminfo";
    
    if (awayScore <= homeScore) {
     tr.classList.add("losing");
    } 
    tr.appendChild(td);
    
    td = document.createElement("td");
    td.className = "bsaway-score-twoweeks bsawayteam-scores-weekone";  
    td.innerHTML = finals[0]["awayScore"];
    tr.appendChild(td);
    
    td = document.createElement("td");
    td.className = "bsaway-score-twoweeks bsawayteam-scores-weektwo";  
    td.innerHTML = finals[1]["awayScore"];
    tr.appendChild(td);
    
    awayTable.appendChild(tr);
    
    let i = 1;
    
    for( let slot of slots ){
      tr = document.createElement("tr");
      if(i%2)
        tr.className = "alt";
      
      td = document.createElement("td");
      td.innerHTML = slot;
      td.className = "slot";
      
      tr.appendChild(td);
      
      td = document.createElement("td");
      td.innerHTML = `<img class="bslogo" src="${players[games[0]['awayTeam'][slot]]['Headshot']}" alt="Away Team Logo" /><span class="playername">${games[0]["awayTeam"][slot]}</span><span class="pos">, ${games[0]["awayTeam"][`${slot}pos`]}</span>`;
      td.className = "bsawayteam-info";
      tr.appendChild(td); 
      td = document.createElement("td");
      td.innerHTML = games[0]["awayTeam"][`${slot}score`];
      td.className = "bsawayteam-scores bsawayteam-scores-weekone";
      tr.appendChild(td);
      if(spaces[slot]){
        if(games[0]["awayTeam"][slot] == games[1]["awayTeam"][slot]) {
          td = document.createElement("td");
          td.innerHTML = games[1]["awayTeam"][`${slot}score`];
          td.className = "bsawayteam-scores bsawayteam-scores-weektwo";
          tr.appendChild(td);
          awayTable.appendChild(tr);
          i++;
          tr = document.createElement("tr");
          if(i%2)
            tr.className = "alt";
          td = document.createElement("td");
          td.colSpan = 4;
          td.innerHTML = "&nbsp;";
          tr.appendChild(td);
          awayTable.appendChild(tr);
          i++;
        } else {
          td = document.createElement("td");
          td.innerHTML = "&nbsp;";
          tr.appendChild(td);
          awayTable.appendChild(tr);
          i++;
          tr = document.createElement("tr");
          if(i%2)
            tr.className = "alt";
          td = document.createElement("td");
          td.innerHTML = "&nbsp;";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = `<img class="bslogo" src="${players[games[1]['awayTeam'][slot]]['Headshot']}" alt="Away Team Logo" /><span class="playername">${games[1]["awayTeam"][slot]}</span><span class="pos">, ${games[1]["awayTeam"][`${slot}pos`]}</span>`;
          td.className = "bsawayteam-info";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = "&nbsp;";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = games[1]["awayTeam"][`${slot}score`];
          td.className = "bsawayteam-scores bsawayteam-scores-weektwo";
          tr.appendChild(td);
          awayTable.appendChild(tr);
          i++;
        }
      } else {
        td = document.createElement("td");
        td.innerHTML = games[1]["awayTeam"][`${slot}score`];
        td.className = "bsawayteam-scores bsawayteam-scores-weektwo";
        tr.appendChild(td);
        awayTable.appendChild(tr);
        i++;
      }
    }
    tr = document.createElement("tr");
    if(i%2)
      tr.className = "alt";
    awayTable.appendChild(tr);
    left.appendChild(awayTable);
  
    const right = document.getElementById("rightside");
    right.innerHTML = "";

    let homeTable = document.createElement("table");
    homeTable.className = "bshometeam";

    tr = document.createElement("tr");
    tr.className = "bshome-team";
    td = document.createElement("td");

    td.className = "bshome-score-twoweeks bshometeam-scores-weekone";
    td.innerHTML = finals[0]["homeScore"];
    tr.appendChild(td);
    
    td = document.createElement("td");

    td.className = "bshome-score-twoweeks bshometeam-scores-weektwo";
    td.innerHTML = finals[1]["homeScore"];
    tr.appendChild(td);
    
    td = document.createElement("td");
    td.className = "bshometeam-teaminfo";
    if( awayScore > homeScore){
      tr.classList.add("losing");
    }
    
    td.innerHTML = `<span>${homeTeam}</span><img class="bslogo" src="${teams[homeTeam]["Logo"]}" alt="Home Team Logo" />`;
    td.colSpan = 2;
    tr.appendChild(td);
    
    homeTable.appendChild(tr);
    
    i = 1;

    for(let slot of slots){
      tr = document.createElement("tr"); 
      if(i%2)
        tr.className = "alt";
      td = document.createElement("td");
      td.innerHTML = games[0]["homeTeam"][`${slot}score`];
      td.className = "bshometeam-scores bshometeam-scores-weekone";
      tr.appendChild(td);
      if(spaces[slot]){
        if(games[0]["homeTeam"][slot] == games[1]["homeTeam"][slot]) {
          td = document.createElement("td");
          td.innerHTML = games[1]["homeTeam"][`${slot}score`];
          td.className = "bshometeam-scores bshometeam-scores-weektwo";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = `<span class="pos">${games[0]["homeTeam"][`${slot}pos`]},&nbsp;</span><span class="playername">${games[0]["homeTeam"][slot]}</span><img class="bslogo" src="${players[games[0]['homeTeam'][slot]]['Headshot']}" alt="Away Team Logo" />`;
          td.className = "bshometeam-info";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = slot;
          td.className = "slot";
          tr.appendChild(td);
          homeTable.appendChild(tr);
          i++;
          tr = document.createElement("tr");
          if(i%2)
            tr.className = "alt";
          td = document.createElement("td");
          td.colSpan = 4;
          td.innerHTML = "&nbsp;";
          tr.appendChild(td);
          homeTable.appendChild(tr);
          i++;
        } else {
          td = document.createElement("td");
          td.innerHTML = "&nbsp;";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = `<span class="pos">${games[0]["homeTeam"][`${slot}pos`]},&nbsp;</span><span class="playername">${games[0]["homeTeam"][slot]}</span><img class="bslogo" src="${players[games[0]['homeTeam'][slot]]['Headshot']}" alt="Away Team Logo" />`;
          td.className = "bshometeam-info";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = slot;
          td.className = "slot";
          tr.appendChild(td);
          homeTable.appendChild(tr);
          i++;
          tr = document.createElement("tr");
          if(i%2)
            tr.className = "alt";
          td = document.createElement("td");
          td.innerHTML = "&nbsp;";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = games[1]["homeTeam"][`${slot}score`];
          td.className = "bshometeam-scores bshometeam-scores-weektwo";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = `<span class="pos">${games[1]["homeTeam"][`${slot}pos`]},&nbsp;</span><span class="playername">${games[1]["homeTeam"][slot]}</span><img class="bslogo" src="${players[games[1]['homeTeam'][slot]]['Headshot']}" alt="Away Team Logo" />`;
          td.className = "bshometeam-info";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = slot;
          td.className = "slot";
          tr.appendChild(td);
          homeTable.appendChild(tr);
          i++;
        }
      } else {
        td = document.createElement("td");
          td.innerHTML = games[1]["homeTeam"][`${slot}score`];
          td.className = "bshometeam-scores bshometeam-scores-weektwo";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = `<span class="pos">${games[0]["homeTeam"][`${slot}pos`]},&nbsp;</span><span class="playername">${games[0]["homeTeam"][slot]}</span><img class="bslogo" src="${players[games[0]['homeTeam'][slot]]['Headshot']}" alt="Away Team Logo" />`;
        td.className = "bshometeam-info";
          tr.appendChild(td);
          td = document.createElement("td");
          td.innerHTML = slot;
          td.className = "slot";
          tr.appendChild(td);
          homeTable.appendChild(tr);
          i++;
      }
    }
    tr = document.createElement("tr");
    if(i%2)
      tr.className = "alt";
    td = document.createElement("td");
    td.innerHTML = finals[0].hfa;
    td.className = "bshometeam-scores bshometeam-scores-weekone";
    tr.appendChild(td);
    td = document.createElement("td");
    td.innerHTML = finals[1].hfa;
    td.className = "bshometeam-scores bshometeam-scores-weektwo";
    tr.appendChild(td);
    td = document.createElement("td");
    td.innerHTML = "HFA";
    td.className = "hfa";
    tr.appendChild(td);
    homeTable.appendChild(tr);
    right.appendChild(homeTable);
    loading("Done!","loading-boxscore", false);
    document.getElementById("currGame").classList.remove("hidden");
  }
}
function insertBracket(games){
  
  var awayScore = 0;
  var homeScore = 0;
  
  var champGames =  games.filter((game) => game.week == 1);
  
  var wildGames =  games.filter((game) => game.week == 2);
  
  var thirdGames =  games.filter((game) => game.week == 3);
  
  var fifthGames =  games.filter((game) => game.week == 5);
  
  var loserGames =  games.filter((game) => game.week == 6);
  
  var seventhGames =  games.filter((game) => game.week == 7);
  var e = document.getElementById("bracket");
  
  var html = "";
  
  if(wildGames.length < 1 && loserGames.length < 1 ){
    //single round playoff
    if(champGames.length){
     html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Championship</span><span class="round champ">Champion</span></div></div>';
      for(var i = 0; i < champGames.length; i++){
        awayScore += +champGames[i].awayScore;
        homeScore += +champGames[i].homeScore;
      }
      html += '<div class="bracket" > <ul class="round round-1"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+champGames[0].homeSeed+'. '+champGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+champGames[0].awaySeed+'. '+champGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+champGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+champGames[0].homeSeed+'. '+champGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+champGames[0].awaySeed+'. '+champGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+champGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
    }
    awayScore = 0;
    homeScore = 0;
    
      if(thirdGames.length){
     html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Third Place Game</span><span class="round champ">Third Place</span></div></div>';
      for(var i = 0; i < thirdGames.length; i++){
        awayScore += +thirdGames[i].awayScore;
        homeScore += +thirdGames[i].homeScore;
      }
      html += '<div class="bracket" > <ul class="round round-1"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+thirdGames[0].homeSeed+'. '+thirdGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+thirdGames[0].awaySeed+'. '+thirdGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+thirdGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+thirdGames[0].homeSeed+'. '+thirdGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+thirdGames[0].awaySeed+'. '+thirdGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+thirdGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
      }
    awayScore = 0;
    homeScore = 0;
    
      if(fifthGames.length){
     html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Fifth Place Game</span><span class="round champ">Fifth Place</span></div></div>';
      for(var i = 0; i < fifthGames.length; i++){
        awayScore += +fifthGames[i].awayScore;
        homeScore += +fifthGames[i].homeScore;
      }
      html += '<div class="bracket" > <ul class="round round-1"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+fifthGames[0].homeSeed+'. '+fifthGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+fifthGames[0].awaySeed+'. '+fifthGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+fifthGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+fifthGames[0].homeSeed+'. '+fifthGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+fifthGames[0].awaySeed+'. '+fifthGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+fifthGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
      }
    
    awayScore = 0;
    homeScore = 0;
    
      if(seventhGames.length){
     html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Seventh Place Game</span><span class="round champ">Seventh Place</span></div></div>';
      for(var i = 0; i < seventhGames.length; i++){
        awayScore += +seventhGames[i].awayScore;
        homeScore += +seventhGames[i].homeScore;
      }
      html += '<div class="bracket" > <ul class="round round-1"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+seventhGames[0].homeSeed+'. '+seventhGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+seventhGames[0].awaySeed+'. '+seventhGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+seventhGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+seventhGames[0].homeSeed+'. '+seventhGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+seventhGames[0].awaySeed+'. '+seventhGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+seventhGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
      }
    
      e.innerHTML = html;
     
   } else if(wildGames.length && loserGames.length < 1 ){
     //wildcards but no consolation bracket
     html = "";
     awayScore = 0;
     homeScore = 0;
     
     html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Wild Card Games</span><span class="round round-2">Championship</span><span class="round champ">Champion</span></div></div><div class="bracket" >';
     
     html += '<ul class="round round-1"><li class="spacer">&nbsp;</li>';
     for(var x = 0; x < wildGames.length; x++){
           if(wildGames[x].awayScore < wildGames[x].homeScore  || (wildGames[x].awayScore == wildGames[x].homeScore && wildGames[x].homeSeed < wildGames[x].awaySeed)) {
             html += '<li class="game game-top winner">'+wildGames[x].homeSeed+'. '+wildGames[x].homeTeam+'<span>'+wildGames[x].awayScore+'</span></li>';
             html += '<li class="game game-spacer">&nbsp;</li>';
             html += '<li class="game game-bottom">'+wildGames[x].awaySeed+'. '+ wildGames[x].awayTeam+'<span>'+wildGames[x].awayScore+'</span></li>';
             html += '<li class="spacer">&nbsp;</li>';
           }  else {
             html += '<li class="game game-top">'+wildGames[x].homeSeed+'. '+wildGames[x].homeTeam+'<span>'+wildGames[x].awayScore+'</span></li>';
             html += '<li class="game game-spacer">&nbsp;</li>';
             html += '<li class="game game-bottom winner">'+wildGames[x].awaySeed+'. '+ wildGames[x].awayTeam+'<span>'+wildGames[x].awayScore+'</span></li>';
             html += '<li class="spacer">&nbsp;</li>';
           }
     }
     html += '</ul>';
     
     if(champGames.length){
     
      for(var i = 0; i < champGames.length; i++){
        awayScore += +champGames[i].awayScore;
        homeScore += +champGames[i].homeScore;
      }
      html += ' <ul class="round round-2"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+champGames[0].homeSeed+'. '+champGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+champGames[0].awaySeed+'. '+champGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+champGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+champGames[0].homeSeed+'. '+champGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+champGames[0].awaySeed+'. '+champGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+champGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
    }
    awayScore = 0;
    homeScore = 0;
    
      if(thirdGames.length){
     html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Third Place Game</span><span class="round champ">Third Place</span></div></div>';
      for(var i = 0; i < thirdGames.length; i++){
        awayScore += +thirdGames[i].awayScore;
        homeScore += +thirdGames[i].homeScore;
      }
      html += '<div class="bracket" > <ul class="round round-1"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+thirdGames[0].homeSeed+'. '+thirdGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+thirdGames[0].awaySeed+'. '+thirdGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+thirdGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+thirdGames[0].homeSeed+'. '+thirdGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+thirdGames[0].awaySeed+'. '+thirdGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+thirdGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
      }
    awayScore = 0;
    homeScore = 0;
    
      if(fifthGames.length){
     html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Fifth Place Game</span><span class="round champ">Fifth Place</span></div></div>';
      for(var i = 0; i < fifthGames.length; i++){
        awayScore += +fifthGames[i].awayScore;
        homeScore += +fifthGames[i].homeScore;
      }
      html += '<div class="bracket" > <ul class="round round-1"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+fifthGames[0].homeSeed+'. '+fifthGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+fifthGames[0].awaySeed+'. '+fifthGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+fifthGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+fifthGames[0].homeSeed+'. '+fifthGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+fifthGames[0].awaySeed+'. '+fifthGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+fifthGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
      }
    
    awayScore = 0;
    homeScore = 0;
    
      if(seventhGames.length){
     html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Seventh Place Game</span><span class="round champ">Seventh Place</span></div></div>';
      for(var i = 0; i < seventhGames.length; i++){
        awayScore += +seventhGames[i].awayScore;
        homeScore += +seventhGames[i].homeScore;
      }
      html += '<div class="bracket" > <ul class="round round-1"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+seventhGames[0].homeSeed+'. '+seventhGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+seventhGames[0].awaySeed+'. '+seventhGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+seventhGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+seventhGames[0].homeSeed+'. '+seventhGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+seventhGames[0].awaySeed+'. '+seventhGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+seventhGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
      }
    
      e.innerHTML = html;
   } else if(wildGames.length && loserGames.length ){
     //wildcards with consolation bracket
     html = "";
     awayScore = 0;
     homeScore = 0;
     
     html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Wild Card Games</span><span class="round round-2">Championship</span><span class="round champ">Champion</span></div></div><div class="bracket" >';
     
     html += '<ul class="round round-1"><li class="spacer">&nbsp;</li>';
     for(var x = 0; x < wildGames.length; x++){
           if(wildGames[x].awayScore < wildGames[x].homeScore  || (wildGames[x].awayScore == wildGames[x].homeScore && wildGames[x].homeSeed < wildGames[x].awaySeed)) {
             html += '<li class="game game-top winner">'+wildGames[x].homeSeed+'. '+wildGames[x].homeTeam+'<span>'+wildGames[x].homeScore+'</span></li>';
             html += '<li class="game game-spacer">&nbsp;</li>';
             html += '<li class="game game-bottom">'+wildGames[x].awaySeed+'. '+ wildGames[x].awayTeam+'<span>'+wildGames[x].awayScore+'</span></li>';
             html += '<li class="spacer">&nbsp;</li>';
           }  else {
             html += '<li class="game game-top">'+wildGames[x].homeSeed+'. '+wildGames[x].homeTeam+'<span>'+wildGames[x].homeScore+'</span></li>';
             html += '<li class="game game-spacer">&nbsp;</li>';
             html += '<li class="game game-bottom winner">'+wildGames[x].awaySeed+'. '+ wildGames[x].awayTeam+'<span>'+wildGames[x].awayScore+'</span></li>';
             html += '<li class="spacer">&nbsp;</li>';
           }
     }
     html += '</ul>';
     
     if(champGames.length){
     
      for(var i = 0; i < champGames.length; i++){
        awayScore += +champGames[i].awayScore;
        homeScore += +champGames[i].homeScore;
      }
      html += ' <ul class="round round-2"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+champGames[0].homeSeed+'. '+champGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+champGames[0].awaySeed+'. '+champGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+champGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+champGames[0].homeSeed+'. '+champGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+champGames[0].awaySeed+'. '+champGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+champGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
    }
    awayScore = 0;
    homeScore = 0;
    
      if(thirdGames.length){
     html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Third Place Game</span><span class="round champ">Third Place</span></div></div>';
      for(var i = 0; i < thirdGames.length; i++){
        awayScore += +thirdGames[i].awayScore;
        homeScore += +thirdGames[i].homeScore;
      }
      html += '<div class="bracket" > <ul class="round round-1"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+thirdGames[0].homeSeed+'. '+thirdGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+thirdGames[0].awaySeed+'. '+thirdGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+thirdGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+thirdGames[0].homeSeed+'. '+thirdGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+thirdGames[0].awaySeed+'. '+thirdGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+thirdGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
      }
     awayScore = 0;
     homeScore = 0;
    html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Consolation Semi-Final</span><span class="round round-2">Fifth Place Game</span><span class="round champ">Consolation Champion</span></div></div><div class="bracket" >';
     
     html += '<ul class="round round-1"><li class="spacer">&nbsp;</li>';
     for(var x = 0; x < loserGames.length; x++){
           if(loserGames[x].awayScore < loserGames[x].homeScore || (loserGames[x].awayScore == loserGames[x].homeScore && loserGames[x].homeSeed < loserGames[x].awaySeed)) {
             html += '<li class="game game-top winner">'+loserGames[x].homeSeed+'. '+loserGames[x].homeTeam+'<span>'+loserGames[x].homeScore+'</span></li>';
             html += '<li class="game game-spacer">&nbsp;</li>';
             html += '<li class="game game-bottom">'+loserGames[x].awaySeed+'. '+ loserGames[x].awayTeam+'<span>'+loserGames[x].awayScore+'</span></li>';
             html += '<li class="spacer">&nbsp;</li>';
           }  else {
             html += '<li class="game game-top">'+loserGames[x].homeSeed+'. '+loserGames[x].homeTeam+'<span>'+loserGames[x].homeScore+'</span></li>';
             html += '<li class="game game-spacer">&nbsp;</li>';
             html += '<li class="game game-bottom winner">'+loserGames[x].awaySeed+'. '+ loserGames[x].awayTeam+'<span>'+loserGames[x].awayScore+'</span></li>';
             html += '<li class="spacer">&nbsp;</li>';
           }
     }
     html += '</ul>';
     
     if(fifthGames.length){
     
      for(var i = 0; i < fifthGames.length; i++){
        awayScore += +fifthGames[i].awayScore;
        homeScore += +fifthGames[i].homeScore;
      }
      html += ' <ul class="round round-2"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+fifthGames[0].homeSeed+'. '+fifthGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+fifthGames[0].awaySeed+'. '+fifthGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+fifthGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+fifthGames[0].homeSeed+'. '+fifthGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+fifthGames[0].awaySeed+'. '+fifthGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+fifthGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
    }
    
    awayScore = 0;
    homeScore = 0;
    
      if(seventhGames.length){
     html += '<div class="tournament"><div class="headings"><div class="rounds"><span class="round round-1">Seventh Place Game</span><span class="round champ">Seventh Place</span></div></div>';
      for(var i = 0; i < seventhGames.length; i++){
        awayScore += +seventhGames[i].awayScore;
        homeScore += +seventhGames[i].homeScore;
      }
      html += '<div class="bracket" > <ul class="round round-1"><li class="spacer">&nbsp;</li>';
      if(awayScore < homeScore || (awayScore == homeScore && champGames[0].homeSeed < champGames[0].awaySeed)) {
        html += '<li class="game game-top winner">'+seventhGames[0].homeSeed+'. '+seventhGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
        html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom ">'+seventhGames[0].awaySeed+'. '+seventhGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+seventhGames[0].homeTeam+'</li></ul>';
        
     } else {
       html += '<li class="game game-top">'+seventhGames[0].homeSeed+'. '+seventhGames[0].homeTeam+'<span>'+homeScore+'</span></li>';
               html += '<li class="game game-spacer">&nbsp;</li>';
        html += '<li class="game game-bottom winner">'+seventhGames[0].awaySeed+'. '+seventhGames[0].awayTeam+ '<span>'+awayScore+'</span></li>';
        html += '<li class="spacer">&nbsp;</li></ul>';
        html += '<ul class="round champ"><li class="game game-top champ winner">'+seventhGames[0].awayTeam+'</li></ul>';
     }
      html += "</div></div>";
      }
    
      e.innerHTML = html;
   }
}
async function showBoxScore(e) {
  
  const week = e.getAttribute("week");
  const year = e.getAttribute("year");
  
  const awayTeam = e.getAttribute("awayTeam");
  const homeTeam = e.getAttribute("homeTeam");

  var buttons = document.getElementsByClassName("boxscore-active");
  
  let games;
  try {
    loading("Loading Game...", "loading-boxscore");
    games = await getGamesFinals(year);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Game!", "loading-boxscore");
  
  const game = games.filter((game) => game.week == week && game.year == year && game.awayTeam == awayTeam && game.homeTeam == homeTeam);
  
  const gameid = game[0].gameid;
  console.log(game)
  loading("Building Boxscore...", "loading-boxscore");
  let boxscore;
  try {
    boxscore = await buildBoxScore(week, year, awayTeam, homeTeam);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
 try {
  loading(`Creating Box Score...`,"loading-boxscore");
  insertBoxScore(Object.values(boxscore), game);
 } catch (error){
   loading(`Error loading object: ${error}`, "loading-boxscore", false, true);
 }
  
  buttons[0].className = "boxscore";

  e.className = "boxscore-active";
}
function toggleBracket(e){
 
  f = document.getElementById("currGame");
  g = document.getElementById("bracket");
  
  if(e.parentElement.id == "reg"){
    e.parentElement.className = "left-option-active";
    document.getElementById("fin").className = "right-option";
    
    g.classList.add("hidden");
    
    
      f.classList.remove("hidden");
    
    
    
  } else if(e.parentElement.id == "fin"){
    e.parentElement.className = "right-option-active";
    document.getElementById("reg").className = "left-option";
    
    f.classList.add("hidden");
    g.classList.remove("hidden");
  }
}
function updateHeadline(year) {
  const e = document.getElementById("headline");
  e.innerHTML = year;
  
  const f = document.getElementsByClassName("tab");

 /* for (let a of f) {
    a.href += `/${year}`;
  } */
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
async function handleYearSelector() {
  let f = document.getElementById("yearSelector");

  let year = f.value;

  let week = 1;

  globalYear = year;

  let scores = document.getElementById("boxscores");
  scores.innerHTML = "";

  let currGame = document.getElementById("currGame");
  currGame.classList.add("hidden");
  
  let left = document.getElementById("leftside");
  left.innerHTML = "";
  
  let right = document.getElementById("rightside");
  right.innerHTML = "";
  
  loading("Loading Boxscores...", "loading-boxscore");
  
  let bracket = document.getElementById("bracket");
  bracket.innerHTML = "";

  let a = document.getElementById("reg");
  toggleBracket(a.children[0]);
  
  loading("Loading Standings...", "loading");
  try {
    standings = await googleJsonToObjStats(
      "SELECT A,B",
      seasons[globalYear]["ID"],
      seasons[globalYear]["Standings GID"]
    );
    loading("Loaded Standings!", "loading");
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }

  updateHeadline(year);
  
  let games;
  try {
    loading("Loading Games...", "loading");
    games = await getGamesFinals(year);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Games!", "loading");
  
  const game = games.filter((game) => game.week == 1 && game.year == year);
  
  const gameid = game[0].gameid;
  
  const homeTeam = game[0].homeTeam;
  const awayTeam = game[0].awayTeam;
  
  loading("Building Boxscore...", "loading-boxscore");
  let boxscore;
  try {
    boxscore = await buildBoxScore(1, year, awayTeam, homeTeam);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
 
 try {
   loading(`Creating Boxscores...`, "loading");
   insertFinals(games, gameid);
 } catch (error) {
   loading(`Error loading object: ${error}`, "loading", false, true);
 }
 insertBracket(games);
 try {
  loading(`Creating Box Score...`,"loading-boxscore");
  insertBoxScore(Object.values(boxscore), game);
 } catch (error){
   loading(`Error loading object: ${error}`, "loading-boxscore", false, true);
 }

}
function addOption(selectElement, text, value) {
  var option = document.createElement("option");
  option.text = text;
  option.value = value;
  selectElement.append(option);
}
async function go(){
  
   while (!teams || !seasons || !standings) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  
  let year = globalYear;
  
  let yearSelector = document.getElementById("yearSelector");
  let lastYear;
  let i = 0;
  let yearIndex;

  for (let yearT of Object.values(seasons)) {
    addOption(yearSelector, yearT["Year"], yearT["Year"]);

    if (yearT["Year"] == year) yearIndex = i;
    i++;
  }
  yearSelector.selectedIndex = yearIndex;
  
  updateHeadline(year);
  
  let games;
  try {
    loading("Loading Games...", "loading");
    games = await getGamesFinals(year);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Games!", "loading");
  
  const game = games.filter((game) => game.week == 1 && game.year == year);
  
  const gameid = game[0].gameid;
  
  const homeTeam = game[0].homeTeam;
  const awayTeam = game[0].awayTeam;
  
  loading("Building Boxscore...", "loading-boxscore");
  let boxscore;
  try {
    boxscore = await buildBoxScore(1, year, awayTeam, homeTeam);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
 
 try {
   loading(`Creating Boxscores...`, "loading");
   insertFinals(games, gameid);
 } catch (error) {
   loading(`Error loading object: ${error}`, "loading", false, true);
 }
 insertBracket(games);
 try {
  loading(`Creating Box Score...`,"loading-boxscore");
  insertBoxScore(Object.values(boxscore), game);
 } catch (error){
   loading(`Error loading object: ${error}`, "loading-boxscore", false, true);
 }
}
go();