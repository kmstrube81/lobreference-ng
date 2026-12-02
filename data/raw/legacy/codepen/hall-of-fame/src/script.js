function changeCurrentItem(n) {
	currentItem = (n + items.length) % items.length;
}

function nextItem(n) {
	hideItem('to-right', n, 1);
}

function previousItem(n) {
	hideItem('to-left',n,-1);
}

function goToItem(year) {
  
  let n = 0;
  
  for(let item of items){
    if(item.getAttribute("year") == year)
      break;
    n++;
  }
  
	if (n < currentItem) {
		hideItem('to-left',n,-2);
	} else {
		hideItem('to-right',n,2);
	}
}

function hideItem(direction,n,i) {
	isEnabled = false;
	items[currentItem].classList.add(direction);
	dots[currentItem].classList.remove('active');
	items[currentItem].addEventListener('animationend', function() {
		this.classList.remove('active', direction);
    switch(i){
      case -2:
        currentItem = n;
        showItem('from-right');
        break;
      case -1:
        changeCurrentItem(n + (1*i));
        showItem('from-right');
        break;
      case 1:
        changeCurrentItem(n + (1*i));
        showItem('from-left');
        break;
      case 2:
        currentItem = n;
        showItem('from-left');
        break;
    }
    
	}, { once: true });
}

function showItem(direction) {
	items[currentItem].classList.add('next', direction);
  
dots[currentItem].classList.add('active');
	items[currentItem].addEventListener('animationend', function() {
		this.classList.remove('next', direction);
		this.classList.add('active');
		isEnabled = true;
	}, { once: true });
}

async function getHOFData() {
  const awardName = "Hall of Fame";
  const id = "19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA"
  const query = encodeURIComponent("SELECT * WHERE B = '" + awardName +"'");
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&tq=${query}`;

  
  const response = await fetch(url);
    
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  const years = {};
    
  let votes = googleJsonToObj(json);
    
  let awards = {};
  let winners = {};
  let losers = {};
  for (const row of Object.values(votes)) {
    
    let playerName = row["name"];
    let year = row["award year"];
    let score = parseInt(row["vote value"]);
    let blurb = row["blurb"];
    
    if (!awards[year]) {
      awards[year] = {};
    }
    if (!awards[year][playerName]) {
      awards[year][playerName] = { "name": playerName, "year": year, "score": score };
      awards[year][playerName]["blurb"] = blurb ? blurb : awards[year][playerName]["blurb"];
        } else {
          awards[year][playerName]["score"] += score;
          awards[year][playerName]["blurb"] = blurb ? blurb : awards[year][playerName]["blurb"];
        }
  }
  for( let [year, row] of Object.entries(awards)){
    let threshold;
    if(year < 2020)
      threshold = 4;
    else
      threshold = 6;
    for( let nominee of Object.values(row)){
      if(nominee.score >= threshold){
        if(!winners[year]){
          winners[year] = {};
        }
        winners[year][nominee.name] = {"name": nominee.name, "votes": nominee.score, "year": year, "blurb": nominee.blurb};
      } else {
        if(!losers[year]){
          losers[year] = {};
        }
        losers[year][nominee.name] = {"name": nominee.name, "votes": nominee.score, "year": year, "blurb": nominee.blurb};
      }
    }
  }
  return { "winners": winners, "losers": losers};    
}

function buildTable(scores){
  const tbody = document.createElement('tbody');
  let tr,td;
  let rows = {};
  
  for (const [year, playerData] of Object.entries(scores["Alltime"])) {
    let label = year.split(' ');
    if(label.length == 1){
      if(!rows["Alltime"])
        rows["Alltime"] = {};
      rows["Alltime"][label[0]] = playerData;
    } else {
      if(!rows[label[0]])
        rows[label[0]] = {};
      rows[label[0]][label[1]] = playerData;
    }
    
  }
  let n = 1;
  for(let [team, row] of Object.entries(rows)){
    if(team == "Alltime") continue;
    tr = document.createElement('tr');
    tr.className = n % 2 ? "" : "alt";
    td = document.createElement('td');
    td.className = 'year';
    td.textContent = team;
    tr.appendChild(td);
    td = document.createElement('td');
    td.className = 'score';
    td.textContent = row["Points"];
    tr.appendChild(td);
    td = document.createElement('td');
    td.className = 'starts';
    td.textContent = row["Starts"];
    tr.appendChild(td);
    td = document.createElement('td');
    td.className = 'avg';
    td.textContent = row["Avg"];
    tr.appendChild(td);
    td = document.createElement('td');
    td.className = 'rank';
    td.textContent = row["Rank"];
    tr.appendChild(td);
    td = document.createElement('td');
    td.className = 'posrank';
    td.textContent = row["PosRank"];
    tr.appendChild(td);
    tbody.appendChild(tr);
    n++;
  }
  tr = document.createElement('tr');
  tr.className = n % 2 ? "" : "alt";
  td = document.createElement('td');
  td.className = 'year';
  td.textContent = "Total";
  tr.appendChild(td);
  td = document.createElement('td');
  td.className = 'score';
  td.textContent = rows["Alltime"]["Points"];
  tr.appendChild(td);
  td = document.createElement('td');
  td.className = 'starts';
  td.textContent = rows["Alltime"]["Starts"];
  tr.appendChild(td);
  td = document.createElement('td');
  td.className = 'avg';
  td.textContent = rows["Alltime"]["Avg"];
  tr.appendChild(td);
  td = document.createElement('td');
  td.className = 'rank';
  td.textContent = rows["Alltime"]["Rank"];
  tr.appendChild(td);
  td = document.createElement('td');
  td.className = 'posrank';
  td.textContent = rows["Alltime"]["PosRank"];
  tr.appendChild(td);
  tbody.appendChild(tr);
  
  return tbody;
}
async function getPlayerScores(id){
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&headers=1`;

  const response = await fetch(url);
    
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  return googleJsonToObj(json);
}
async function getPlayerStats(id,gid){
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&gid=${gid}&headers=0`;

  const response = await fetch(url);
    
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  return googleJsonToObjStats(json);
}
async function buildBios(years, losers, players, currentYear){
  
  let item,cantainer,awardContainer,left,headshot,middle,name,pos,info,table,thead,tr,th,tbody,td,blurb,li;
  let active = "active";
  let e = document.getElementById("inner");
  let f = document.getElementById("peeps");
  let g = document.getElementById("also-tbody");
  f.replaceChildren();
  for(let winners of Object.values(years)){
    for(let player of Object.values(winners)){
      let scores = await getPlayerScores(players[player.name]["ID"]);
      let stats = await getPlayerStats(players[player.name]["ID"],players[player.name]["Stats GID"]);
      
      item = document.createElement('div');
      item.className = player.year != currentYear ? `item ${active} hidden` : `item ${active}`;
      item.setAttribute("year", player.year);
      
      
      cantainer = document.createElement('div');
      cantainer.className = 'cantainer';
      
      awardContainer = document.createElement('div');
      awardContainer.className = "awardContainer";
      
      left = document.createElement('div');
      left.className = "left-column";
      headshot = document.createElement('img');
      headshot.src = players[player.name]["Headshot"];
      headshot.alt = "Player Headshot";
      headshot.className = "profile-picture";
      left.appendChild(headshot);
      
      middle = document.createElement('div');
      middle.className = "middle-column";    
      info = document.createElement('div');
      info.className = 'player-info'; 
      name = document.createElement('span');    
      name.className = 'name';
      name.textContent = player.name;
      pos = document.createElement('span');
      pos.className = 'pos';
      pos.textContent = players[player.name]["Position"];
      info.appendChild(name);
      info.appendChild(pos);
      middle.appendChild(info);
      
      info = document.createElement('div');
      info.className = 'player-info';
      blurb = document.createElement('p');
      blurb.textContent = stats["teams"];
      info.appendChild(blurb);
      blurb = document.createElement('p');
      blurb.textContent = `${player.votes} Votes`;
      info.appendChild(blurb);
      table = document.createElement('table');
      table.className = "playerTable";
      thead = document.createElement('thead');
      tbody = document.createElement('tbody');
      tr = document.createElement('tr');
      tr.className = "hed1";
      th = document.createElement('th');
      th.setAttribute("colspan",6);
      th.textContent = "Career Stats";
      tr.appendChild(th);
      thead.appendChild(tr);
      tr = document.createElement('tr');
      tr.className = "hed2";
      th = document.createElement('th');
      th.className = 'year';
      th.textContent = "Team";
      tr.appendChild(th);
      th = document.createElement('th');
      th.className = 'score';
      th.textContent = "Points";
      tr.appendChild(th);
      th = document.createElement('th');
      th.className = 'starts';
      th.textContent = "Starts";
      tr.appendChild(th);
      th = document.createElement('th');
      th.className = 'avg';
      th.textContent = "Avg";
      tr.appendChild(th);
      th = document.createElement('th');
      th.className = 'rank';
      th.textContent = "Rank";
      tr.appendChild(th);
      th = document.createElement('th');
      th.className = 'posrank';
      th.textContent = "PosRank";
      tr.appendChild(th);
      thead.appendChild(tr);
      table.appendChild(thead);
      
      table.appendChild(buildTable(scores));
      
      blurb = document.createElement('p');
      blurb.textContent = player.blurb;
      
      
      middle.appendChild(info);
      awardContainer.appendChild(left);
      awardContainer.appendChild(middle);
      awardContainer.appendChild(table);
      awardContainer.appendChild(blurb);
      cantainer.appendChild(awardContainer);
      item.appendChild(cantainer);
      
      e.appendChild(item);
      li = document.createElement('li');
      li.className = player.year != currentYear ? `${active} hidden` : `${active}`;
      li.setAttribute("year", player.year);
      active = "";
      f.appendChild(li);
      
    }
  }
  
  let n = 1;
  for(let [year, Ls] of Object.entries(losers)){
    
    for(let loser of Object.values(Ls)){
      tr = document.createElement('tr');
      let classy = n % 2 ? "" : "alt";
      if(classy) tr.classList.add( classy );
      
      classy = year != currentYear ? "hidden" : "";
      if(classy) tr.classList.add( classy );
      tr.setAttribute("year", year);
      td = document.createElement('td');
      td.className = "year";
      td.textContent = loser.votes;
      tr.appendChild(td);
      
      td = document.createElement('td');
      td.className = "pos";
      td.textContent = players[loser.name]["Position"];
      tr.appendChild(td);

      td = document.createElement('td');
      td.className = "name";
      td.textContent = loser.name;
      tr.appendChild(td);

      let scores = await getPlayerScores(players[loser.name]["ID"]);

      td = document.createElement('td');
      td.className = "score";
      td.textContent = scores["Alltime"]["Points"];
      tr.appendChild(td);

      td = document.createElement('td');
      td.className = "starts";
      td.textContent = scores["Alltime"]["Starts"];
      tr.appendChild(td);

      td = document.createElement('td');
      td.className = "avg";
      td.textContent = scores["Alltime"]["Avg"];
      tr.appendChild(td);

      td = document.createElement('td');
      td.className = "rank";
      td.textContent = scores["Alltime"]["Rank"];
      tr.appendChild(td);

      td = document.createElement('td');
      td.className = "posrank";
      td.textContent = scores["Alltime"]["PosRank"];
      tr.appendChild(td);

      g.appendChild(tr);
    }
  }
}
async function getPlayers(){
  
  const playersId = "1Ymgh8zdDIAStSANGvh2FEH2wQAcMZmVK704BFZUSOp4";
    const playerIdUrl = `https://docs.google.com/spreadsheets/d/${playersId}/gviz/tq?tqx=out:json&headers=1`;

    const playerIdResponse = await fetch(playerIdUrl);
    const playerIdData = await playerIdResponse.text();
    const playerIdJsonString = playerIdData.slice(47, -2);
    const playerIdJson = JSON.parse(playerIdJsonString);
  
  return googleJsonToObj(playerIdJson);
}
async function getPlayerData(year, playerName){
  
  const playersId = "1Ymgh8zdDIAStSANGvh2FEH2wQAcMZmVK704BFZUSOp4";
  const playerIdQuery = encodeURIComponent(`SELECT * WHERE A = "${playerName}"`);
    const playerIdUrl = `https://docs.google.com/spreadsheets/d/${playersId}/gviz/tq?tqx=out:json&tq=${playerIdQuery}`;

    const playerIdResponse = await fetch(playerIdUrl);
    const playerIdData = await playerIdResponse.text();
    const playerIdJsonString = playerIdData.slice(47, -2);
    const playerIdJson = JSON.parse(playerIdJsonString);

    const playerId = playerIdJson.table.rows[0].c[2].v;
    const playerGid = playerIdJson.table.rows[0].c[4].v;

    const yearQuery = encodeURIComponent(`SELECT * WHERE A = '${year}'`);
    const playerUrl = `https://docs.google.com/spreadsheets/d/${playerId}/gviz/tq?tqx=out:json&headers=1&tq=${yearQuery}`;

    const playerResponse = await fetch(playerUrl);
    const playerDataText = await playerResponse.text();
    const playerJsonString = playerDataText.slice(47, -2);
    const playerJson = JSON.parse(playerJsonString);

    let pos, headshot, score, starts, avg, rank, posRank, teams = "";
  
    for (let i = 7; i < playerJson.table.cols.length; i += 5) {
      if(!playerJson.table.rows[0].c[i])
        continue;
      if (parseInt(playerJson.table.rows[0].c[i].v) > 0) {
        if (!teams) {
          teams = playerJson.table.cols[i].label.split(' ')[0];
        } else if (teams.indexOf(playerJson.table.cols[i].label.split(' ')[0]) === -1) {
          teams += ", " + playerJson.table.cols[i].label.split(' ')[0];
        }
      }
    }
  
    const playerStatsUrl = `https://docs.google.com/spreadsheets/d/${playerId}/gviz/tq?tqx=out:json&gid=${playerGid}&headers=0`;
    const playerStatsResponse = await fetch(playerStatsUrl);
    const playerStatsDataText = await playerStatsResponse.text();
    const playerStatsJsonString = playerStatsDataText.slice(47, -2);
    const playerStatsJson = JSON.parse(playerStatsJsonString);

pos = playerStatsJson.table.rows[1].c[1].v;
headshot = playerStatsJson.table.rows[2].c[1].v;
  
const row = {
  "year": year,
  "pos": pos,
  "logo": headshot,
  "name": playerName,
  "teams": teams,
  "score": playerJson.table.rows[0].c[1].v,
  "starts": playerJson.table.rows[0].c[2].v,
  "avg": playerJson.table.rows[0].c[3].v,
  "rank": playerJson.table.rows[0].c[4].v,
  "posrank": playerJson.table.rows[0].c[5].v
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
  const query = encodeURIComponent("SELECT * WHERE (B = '" + awardName +"') and (C = "+year+")");
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&tq=${query}`;
  
  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  const nominees = {};
  var topPlayer = "";
  var topScore = 0;
  
  for (const row of json.table.rows) {    
    let playerName = "";
    let score = 0;
    
    playerName = row.c[3].v;
    if (!nominees[playerName]) {
      nominees[playerName] = {};
      nominees[playerName]["score"] = 0;
      nominees[playerName]["votes"] = 0;
    }
    
    score = row.c[4].v;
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
async function buildDetailsHTML(year, votes){
  const table = {};
  
  for (const [name, playerData] of Object.entries(votes)) {
    
    table[name] = await getPlayerData(year, name);
    table[name].votes = playerData.votes;
  }
  return table;
}
async function insertDetails(data){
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
      winnerTeams = await getTeamNames(row.teams);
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
async function getTeamNames(teams){
  var teamNames = "";
  for(team of teams.split(',')){
    team = team.trim();
    
    let value = await getTeamName(team);
    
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
 
  let e = document.getElementById("yearSelector");
  let n = 0;
  let year = e.value;
  e = document.getElementById("reg");
  
  e = document.getElementById("yearClass");
  e.innerHTML = `${year}`;
  
  let g = document.getElementById("also-tbody");
  
  let rows = Array.from(g.querySelectorAll('tr'));
  
  for(let row of rows){
    
    if(row.getAttribute("year") != year){
      row.classList.remove("alt");
      row.classList.add("hidden");
    } else {
      row.classList.remove("hidden");
      if(n%2)
        row.classList.add("alt");
      n++;
    }
  }
  
  goToItem(year);
  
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
  
 if(window.innerWidth < 974){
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
function googleJsonToObj(json, label = "A"){
  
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
function googleJsonToObjStats(json){
  
  let obj = {};
 
  for (let row of json.table.rows){
    
    let key = row.c[0].v ? row.c[0].v : row.c[0].f;
    let value = row.c[1].v ? row.c[1].v : row.c[1].f;
    obj[key] = value;
  }
  return obj;
}
async function go(){
  let year = 2016
  let votes = await getHOFData();
  insertYears(votes.winners);
  let players = await getPlayers();
  await buildBios(votes.winners, votes.losers, players, year);
  
items = document.querySelectorAll('.carousel .item');
dots = document.querySelectorAll('.carousel-indicators li');
currentItem = 0;
isEnabled = true;
  
document.querySelector('.carousel-control.left').addEventListener('click', function() {
	if (isEnabled) {
		previousItem(currentItem);
	}
});

document.querySelector('.carousel-control.right').addEventListener('click', function() {
	if (isEnabled) {
		nextItem(currentItem);
	}
});

}
window.addEventListener('resize', onResize);
go();
