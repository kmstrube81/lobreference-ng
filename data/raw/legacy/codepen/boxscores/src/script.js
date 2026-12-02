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
  const id = "1i8cIG7hqDObRI22nu-6brba-uN7gntTtcwqS3_zu6io";
  const gid = "1736505371";

  let finals;
  try {
    finals = await googleJsonToObj(`SELECT * WHERE C = ${year}`, id, gid);
  } catch (error) {
    loading(`Error loading object: {error}`, "loading", false, true);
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
async function getGameFinal(gameid) {
  const id = "1i8cIG7hqDObRI22nu-6brba-uN7gntTtcwqS3_zu6io";
  const gid = "1736505371";

  let row;
  try {
    row = await googleJsonToObj(`SELECT * WHERE A = ${gameid}`, id, gid);
  } catch (error) {
    loading(`Error loading object: {error}`, "loading", false, true);
  }

  return {
    gameid: row[gameid]["ID"],
    week: row[gameid]["Week"],
    year: row[gameid]["Year"],
    awayTeam: row[gameid]["Away Team"],
    homeTeam: row[gameid]["Home Team"],
    awayScore: row[gameid]["Away Team Score"],
    homeScore: row[gameid]["Home Team Score"]
  };
}
function insertFinals(week, games, gameid) {
  let html = "";
  let awayClass;
  let homeClass;
  let e = document.getElementById("boxscores");

  let active = "";

  for (let game of games) {
    if (game.gameid === gameid) active = "-active";
    else active = "";

    awayClass = "";
    homeClass = "";
    if (game.homeScore < game.awayScore) homeClass = "losing";
    else awayClass = "losing";
    if (game.week == week) {
      html += `<div class="scorebug" week="${game.week}" gameid="${game.id}">`;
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
      html += `<div class="right-side"><button gameid="${game.gameid}" class="boxscore${active}" onClick="showBoxScore(this)">Box Score</button></div>`;
      html += `</div>`;
    } else {
      html += `<div class="scorebug hidden" week="${game.week}" gameid="${game.id}">`;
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
      html += `<div class="right-side"><button gameid="${game.gameid}" class="boxscore${active}" onClick="showBoxScore(this)">Box Score</button></div>`;
      html += `</div>`;
    }
  }
  e.innerHTML = html;
}
async function buildBoxScore(gameid) {
  document.getElementById("currGame").classList.add("hidden");

  const id = "1i8cIG7hqDObRI22nu-6brba-uN7gntTtcwqS3_zu6io";

  const query = encodeURIComponent(`SELECT * WHERE A = ${gameid}`);

  let entries;

  try {
    entries = await googleJsonToObj(
      `SELECT * WHERE A = ${gameid}`,
      id,
      0,
      1,
      "J"
    );
  } catch (error) {
    loading(`Error loading object: {error}`, "loading", false, true);
  }

  let newgameid = 0;
  let oldgameid = 0;
  const boxScores = new Array();
  let awayQBFlag;
  let awayRBFlag;
  let awayWR1Flag;
  let awayWR2Flag;
  let awayTEFlag;
  let awayFLEX1Flag;
  let awayFLEX2Flag;
  let awayDSTFlag;
  let awayKFlag;
  let homeQBFlag;
  let homeRBFlag;
  let homeWR1Flag;
  let homeWR2Flag;
  let homeTEFlag;
  let homeFLEX1Flag;
  let homeFLEX2Flag;
  let homeDSTFlag;
  let homeKFlag;
  const awayTeam = {};
  const homeTeam = {};

  for (let row of Object.values(entries)) {
    awayQBFlag = false;
    awayRBFlag = false;
    awayWR1Flag = false;
    awayWR2Flag = false;
    awayTEFlag = false;
    awayFLEX1Flag = false;
    awayFLEX2Flag = false;
    awayDSTFlag = false;
    awayKFlag = false;
    homeQBFlag = false;
    homeRBFlag = false;
    homeWR1Flag = false;
    homeWR2Flag = false;
    homeTEFlag = false;
    homeFLEX1Flag = false;
    homeFLEX2Flag = false;
    homeDSTFlag = false;
    homeKFlag = false;

    awayTeam.gameid = row["Game ID"];
    homeTeam.gameid = row["Game ID"];
    awayTeam.week = row["Week"];
    homeTeam.week = row["Week"];
    awayTeam.year = row["Year"];
    homeTeam.year = row["Year"];
    awayTeam.name = row["Away Team"];
    homeTeam.name = row["Home Team"];
    switch (row["Position"]) {
      case "awayqb":
        awayQBFlag = true;
        break;
      case "awayrb":
        awayRBFlag = true;
        break;
      case "awaywr1":
        awayWR1Flag = true;
        break;
      case "awaywr2":
        awayWR2Flag = true;
        break;
      case "awayte":
        awayTEFlag = true;
        break;
      case "awayflex1":
        awayFLEX1Flag = true;
        break;
      case "awayflex2":
        awayFLEX2Flag = true;
      case "awaydst":
        awayDSTFlag = true;
        break;
      case "awayk":
        awayKFlag = true;
        break;
      case "homeqb":
        homeQBFlag = true;
        break;
      case "homerb":
        homeRBFlag = true;
        break;
      case "homewr1":
        homeWR1Flag = true;
        break;
      case "homewr2":
        homeWR2Flag = true;
        break;
      case "homete":
        homeTEFlag = true;
        break;
      case "homeflex1":
        homeFLEX1Flag = true;
        break;
      case "homeflex2":
        homeFLEX2Flag = true;
      case "homedst":
        homeDSTFlag = true;
        break;
      case "homek":
        homeKFlag = true;
        break;
    }
    if (awayQBFlag) awayTeam.QB = row["Player Name"];
    else if (awayRBFlag) awayTeam.RB = row["Player Name"];
    else if (awayWR1Flag) awayTeam.WR1 = row["Player Name"];
    else if (awayWR2Flag) awayTeam.WR2 = row["Player Name"];
    else if (awayTEFlag) awayTeam.TE = row["Player Name"];
    else if (awayFLEX1Flag) awayTeam.FLEX1 = row["Player Name"];
    else if (awayFLEX2Flag) awayTeam.FLEX2 = row["Player Name"];
    else if (awayDSTFlag) awayTeam.DST = row["Player Name"];
    else if (awayKFlag) awayTeam.K = row["Player Name"];
    else if (homeQBFlag) homeTeam.QB = row["Player Name"];
    else if (homeRBFlag) homeTeam.RB = row["Player Name"];
    else if (homeWR1Flag) homeTeam.WR1 = row["Player Name"];
    else if (homeWR2Flag) homeTeam.WR2 = row["Player Name"];
    else if (homeTEFlag) homeTeam.TE = row["Player Name"];
    else if (homeFLEX1Flag) homeTeam.FLEX1 = row["Player Name"];
    else if (homeFLEX2Flag) homeTeam.FLEX2 = row["Player Name"];
    else if (homeDSTFlag) homeTeam.DST = row["Player Name"];
    else if (homeKFlag) homeTeam.K = row["Player Name"];

    if (awayQBFlag) awayTeam.QBscore = row["Points"];
    else if (awayRBFlag) awayTeam.RBscore = row["Points"];
    else if (awayWR1Flag) awayTeam.WR1score = row["Points"];
    else if (awayWR2Flag) awayTeam.WR2score = row["Points"];
    else if (awayTEFlag) awayTeam.TEscore = row["Points"];
    else if (awayFLEX1Flag) awayTeam.FLEX1score = row["Points"];
    else if (awayFLEX2Flag) awayTeam.FLEX2score = row["Points"];
    else if (awayDSTFlag) awayTeam.DSTscore = row["Points"];
    else if (awayKFlag) awayTeam.Kscore = row["Points"];
    else if (homeQBFlag) homeTeam.QBscore = row["Points"];
    else if (homeRBFlag) homeTeam.RBscore = row["Points"];
    else if (homeWR1Flag) homeTeam.WR1score = row["Points"];
    else if (homeWR2Flag) homeTeam.WR2score = row["Points"];
    else if (homeTEFlag) homeTeam.TEscore = row["Points"];
    else if (homeFLEX1Flag) homeTeam.FLEX1score = row["Points"];
    else if (homeFLEX2Flag) homeTeam.FLEX2score = row["Points"];
    else if (homeDSTFlag) homeTeam.DSTscore = row["Points"];
    else if (homeKFlag) homeTeam.Kscore = row["Points"];

    if (awayQBFlag) awayTeam.QBpos = row["Player Position"];
    else if (awayRBFlag) awayTeam.RBpos = row["Player Position"];
    else if (awayWR1Flag) awayTeam.WR1pos = row["Player Position"];
    else if (awayWR2Flag) awayTeam.WR2pos = row["Player Position"];
    else if (awayTEFlag) awayTeam.TEpos = row["Player Position"];
    else if (awayFLEX1Flag) awayTeam.FLEX1pos = row["Player Position"];
    else if (awayFLEX2Flag) awayTeam.FLEX2pos = row["Player Position"];
    else if (awayDSTFlag) awayTeam.DSTpos = row["Player Position"];
    else if (awayKFlag) awayTeam.Kpos = row["Player Position"];
    else if (homeQBFlag) homeTeam.QBpos = row["Player Position"];
    else if (homeRBFlag) homeTeam.RBpos = row["Player Position"];
    else if (homeWR1Flag) homeTeam.WR1pos = row["Player Position"];
    else if (homeWR2Flag) homeTeam.WR2pos = row["Player Position"];
    else if (homeTEFlag) homeTeam.TEpos = row["Player Position"];
    else if (homeFLEX1Flag) homeTeam.FLEX1pos = row["Player Position"];
    else if (homeFLEX2Flag) homeTeam.FLEX2pos = row["Player Position"];
    else if (homeDSTFlag) homeTeam.DSTpos = row["Player Position"];
    else if (homeKFlag) homeTeam.Kpos = row["Player Position"];
  }

  return { awayTeam: awayTeam, homeTeam: homeTeam };
}
function insertBoxScore(game, awayTeam, homeTeam, hfa) {
  let awayScore = game.awayScore;
  let homeScore = game.homeScore;
  if (awayScore > homeScore) {
    document.getElementById("away-team-info").classList.remove("losing");
    document.getElementById("away-team-score").classList.remove("losing");
    document.getElementById("away-team-name").innerHTML = awayTeam.name;
    document.getElementById("away-team-logo").src =
      teams[awayTeam.name]["Logo"];
    document.getElementById("away-team-score").innerHTML = awayScore;
    document.getElementById("home-team-name").innerHTML = homeTeam.name;
    document.getElementById("home-team-logo").src =
      teams[homeTeam.name]["Logo"];
    document.getElementById("home-team-score").innerHTML = homeScore;
    document.getElementById("home-team-info").classList.add("losing");
    document.getElementById("home-team-score").classList.add("losing");
  } else {
    document.getElementById("home-team-info").classList.remove("losing");
    document.getElementById("home-team-score").classList.remove("losing");
    document.getElementById("away-team-info").classList.add("losing");
    document.getElementById("away-team-score").classList.add("losing");
    document.getElementById("away-team-name").innerHTML = awayTeam.name;
    document.getElementById("away-team-logo").src =
      teams[awayTeam.name]["Logo"];
    document.getElementById("away-team-score").innerHTML = awayScore;
    document.getElementById("home-team-name").innerHTML = homeTeam.name;
    document.getElementById("home-team-logo").src =
      teams[homeTeam.name]["Logo"];
    document.getElementById("home-team-score").innerHTML = homeScore;
  }
  document.getElementById("away-team-qblogo").src =
    players[awayTeam.QB]["Headshot"];
  document.getElementById("away-team-qb").innerHTML = awayTeam.QB;
  document.getElementById("away-team-qbpos").innerHTML = ", " + awayTeam.QBpos;
  document.getElementById("away-team-qbscore").innerHTML = awayTeam.QBscore;
  document.getElementById("away-team-rblogo").src =
    players[awayTeam.RB]["Headshot"];
  document.getElementById("away-team-rb").innerHTML = awayTeam.RB;
  document.getElementById("away-team-rbpos").innerHTML = ", " + awayTeam.RBpos;
  document.getElementById("away-team-rbscore").innerHTML = awayTeam.RBscore;
  document.getElementById("away-team-wr1logo").src =
    players[awayTeam.WR1]["Headshot"];
  document.getElementById("away-team-wr1").innerHTML = awayTeam.WR1;
  document.getElementById("away-team-wr1pos").innerHTML =
    ", " + awayTeam.WR1pos;
  document.getElementById("away-team-wr1score").innerHTML = awayTeam.WR1score;
  document.getElementById("away-team-wr2logo").src =
    players[awayTeam.WR2]["Headshot"];
  document.getElementById("away-team-wr2").innerHTML = awayTeam.WR2;
  document.getElementById("away-team-wr2pos").innerHTML =
    ", " + awayTeam.WR2pos;
  document.getElementById("away-team-wr2score").innerHTML = awayTeam.WR2score;
  document.getElementById("away-team-telogo").src =
    players[awayTeam.TE]["Headshot"];
  document.getElementById("away-team-te").innerHTML = awayTeam.TE;
  document.getElementById("away-team-tepos").innerHTML = ", " + awayTeam.TEpos;
  document.getElementById("away-team-tescore").innerHTML = awayTeam.TEscore;
  document.getElementById("away-team-flex1logo").src =
    players[awayTeam.FLEX1]["Headshot"];
  document.getElementById("away-team-flex1").innerHTML = awayTeam.FLEX1;
  document.getElementById("away-team-flex1pos").innerHTML =
    ", " + awayTeam.FLEX1pos;
  document.getElementById("away-team-flex1score").innerHTML =
    awayTeam.FLEX1score;
  document.getElementById("away-team-flex2logo").src =
    players[awayTeam.FLEX2]["Headshot"];
  document.getElementById("away-team-flex2").innerHTML = awayTeam.FLEX2;
  document.getElementById("away-team-flex2pos").innerHTML =
    ", " + awayTeam.FLEX2pos;
  document.getElementById("away-team-flex2score").innerHTML =
    awayTeam.FLEX2score;
  document.getElementById("away-team-dstlogo").src =
    players[awayTeam.DST]["Headshot"];
  document.getElementById("away-team-dst").innerHTML = awayTeam.DST;
  document.getElementById("away-team-dstpos").innerHTML =
    ", " + awayTeam.DSTpos;
  document.getElementById("away-team-dstscore").innerHTML = awayTeam.DSTscore;
  document.getElementById("away-team-klogo").src =
    players[awayTeam.K]["Headshot"];
  document.getElementById("away-team-k").innerHTML = awayTeam.K;
  document.getElementById("away-team-kpos").innerHTML = ", " + awayTeam.Kpos;
  document.getElementById("away-team-kscore").innerHTML = awayTeam.Kscore;

  document.getElementById("home-team-qblogo").src =
    players[homeTeam.QB]["Headshot"];
  document.getElementById("home-team-qb").innerHTML = homeTeam.QB;
  document.getElementById("home-team-qbpos").innerHTML =
    homeTeam.QBpos + ",&nbsp";
  document.getElementById("home-team-qbscore").innerHTML = homeTeam.QBscore;
  document.getElementById("home-team-rblogo").src =
    players[homeTeam.RB]["Headshot"];
  document.getElementById("home-team-rb").innerHTML = homeTeam.RB;
  document.getElementById("home-team-rbpos").innerHTML =
    homeTeam.RBpos + ",&nbsp";
  document.getElementById("home-team-rbscore").innerHTML = homeTeam.RBscore;
  document.getElementById("home-team-wr1logo").src =
    players[homeTeam.WR1]["Headshot"];
  document.getElementById("home-team-wr1").innerHTML = homeTeam.WR1;
  document.getElementById("home-team-wr1pos").innerHTML =
    homeTeam.WR1pos + ",&nbsp";
  document.getElementById("home-team-wr1score").innerHTML = homeTeam.WR1score;
  document.getElementById("home-team-wr2logo").src =
    players[homeTeam.WR2]["Headshot"];
  document.getElementById("home-team-wr2").innerHTML = homeTeam.WR2;
  document.getElementById("home-team-wr2pos").innerHTML =
    homeTeam.WR2pos + ",&nbsp";
  document.getElementById("home-team-wr2score").innerHTML = homeTeam.WR2score;
  document.getElementById("home-team-telogo").src =
    players[homeTeam.TE]["Headshot"];
  document.getElementById("home-team-te").innerHTML = homeTeam.TE;
  document.getElementById("home-team-tepos").innerHTML =
    homeTeam.TEpos + ",&nbsp";
  document.getElementById("home-team-tescore").innerHTML = homeTeam.TEscore;
  document.getElementById("home-team-flex1logo").src =
    players[homeTeam.FLEX1]["Headshot"];
  document.getElementById("home-team-flex1").innerHTML = homeTeam.FLEX1;
  document.getElementById("home-team-flex1pos").innerHTML =
    homeTeam.FLEX1pos + ",&nbsp";
  document.getElementById("home-team-flex1score").innerHTML =
    homeTeam.FLEX1score;
  document.getElementById("home-team-flex2logo").src =
    players[homeTeam.FLEX2]["Headshot"];
  document.getElementById("home-team-flex2").innerHTML = homeTeam.FLEX2;
  document.getElementById("home-team-flex2pos").innerHTML =
    homeTeam.FLEX2pos + ",&nbsp";
  document.getElementById("home-team-flex2score").innerHTML =
    homeTeam.FLEX2score;
  document.getElementById("home-team-dstlogo").src =
    players[homeTeam.DST]["Headshot"];
  document.getElementById("home-team-dst").innerHTML = homeTeam.DST;
  document.getElementById("home-team-dstpos").innerHTML =
    homeTeam.DSTpos + ",&nbsp";
  document.getElementById("home-team-dstscore").innerHTML = homeTeam.DSTscore;
  document.getElementById("home-team-klogo").src =
    players[homeTeam.K]["Headshot"];
  document.getElementById("home-team-k").innerHTML = homeTeam.K;
  document.getElementById("home-team-kpos").innerHTML =
    homeTeam.Kpos + ",&nbsp";
  document.getElementById("home-team-kscore").innerHTML = homeTeam.Kscore;

  document.getElementById("hfascore").innerHTML = hfa;
  loading("Done!", "loading-boxscore", false);
  document.getElementById("currGame").classList.remove("hidden");
}
async function showBoxScore(e) {
  const buttons = document.getElementsByClassName("boxscore-active");

  buttons[0].className = "boxscore";

  e.className = "boxscore-active";

  const gameid = e.getAttribute("gameid");

  loading("Building Boxscore...", "loading-boxscore");

  const boxScore = await buildBoxScore(gameid);

  const game = await getGameFinal(gameid);

  const years = await googleJsonToObj(
    encodeURIComponent(`SELECT * WHERE A = ${game.year}`),
    "1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4"
  );

  insertBoxScore(
    game,
    boxScore.awayTeam,
    boxScore.homeTeam,
    years[game.year]["HFA"]
  );

  loading("Done!", "loading-boxscore", false);
}
function insertWeeks(numWeeks) {
  let mySelect = document.getElementById("weekSelect");

  for (b = 0; b < numWeeks; b++) {
    addOption(mySelect, "Week " + (+b + +1), +b + +1);
  }
}
function addOption(selectElement, text, value) {
  var option = document.createElement("option");
  option.text = text;
  option.value = value;
  selectElement.append(option);
}
function updateMatchups() {
  var selectElement = document.getElementById("weekSelect");
  var selectedValue = selectElement.value;
  var scorebugs = document.getElementsByClassName("scorebug");
  var sb;
  for (var i = 0; i < scorebugs.length; i++) {
    sb = scorebugs[i];
    if (sb.getAttribute("week") != selectedValue) {
      sb.classList.add("hidden");
    } else {
      sb.classList.remove("hidden");
    }
  }
}
function updateHeadline(year) {
  const e = document.getElementById("headline");
  e.innerHTML = year;

  /* const f = document.getElementsByClassName("tab");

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
async function handleYearSelector() {
  let f = document.getElementById("yearSelector");

  let year = f.value;

  let week = 1;

  globalYear = year;

  let scores = document.getElementById("boxscores");
  scores.innerHTML = "";

  let weekSelect = document.getElementById("weekSelect");
  weekSelect.innerHTML = "";

  let currGame = document.getElementById("currGame");
  loading("Loading Boxscores...", "loading-boxscore");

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

  loading("Loading Games...", "loading");
  let games;
  try {
    games = await getGamesFinals(year);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Games!", "loading");

  const game = games.filter((game) => game.week == week)[0];
  const gameid = game.gameid;

  loading("Building Boxscores...", "loading");
  let boxScore;
  try {
    boxScore = await buildBoxScore(gameid);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Boxscore built!", "loading");

  insertFinals(week, games, gameid);
  insertWeeks(seasons[year]["Num Weeks"]);

  insertBoxScore(
    game,
    boxScore.awayTeam,
    boxScore.homeTeam,
    seasons[year]["HFA"]
  );

  loading("Done!", "loading", false);
}
async function go() {
  while (!teams || !seasons || !standings) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  let year = globalYear;
  let week = 1;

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

  loading("Loading Games...", "loading");
  let games;
  try {
    games = await getGamesFinals(year);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Games!", "loading");
  const game = games.filter((game) => game.week == week)[0];
  const gameid = game.gameid;

  loading("Building Boxscores...", "loading");
  let boxScore;
  try {
    boxScore = await buildBoxScore(gameid);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Boxscore built!", "loading");

  insertFinals(week, games, gameid);
  insertWeeks(seasons[year]["Num Weeks"]);

  insertBoxScore(
    game,
    boxScore.awayTeam,
    boxScore.homeTeam,
    seasons[year]["HFA"]
  );

  loading("Done!", "loading", false);
}
go();
