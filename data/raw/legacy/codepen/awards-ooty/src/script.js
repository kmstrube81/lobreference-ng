async function getOotYData() {
  const awardName = "Owner of the Year";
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
  
  let owners = await googleJsonToObj(`SELECT *`, "10cqIJpoWFq-5iu2k4rvHdmuyX7uCIZgMXiccoc5PYWc");
  
  for (const [year, playerData] of Object.entries(years)) {
    
    table[year] = await getOwnerData(year, playerData.topPlayer, owners, seasons, teams);
    
  }
  
  return table;
}

async function getOwnerData(year, playerName, owners, seasons, teams){
  
  let stats = await googleJsonToObjStats(`SELECT A,B`, owners[playerName].id);

  const team = parseOwnershipHistory(year, stats.ownershiphistory);
  const headshot = stats.logo ? stats.logo : "https://lh3.googleusercontent.com/d/17i8-h8BjwSx1Jjt9zHl9RxXokGI1pqHJ";
  
  const abr = teams[team]["Abbreviation"]
  const short = teams[team]["Short Code"]
 
  const yearId = seasons[year]["ID"];
  const yearGid = seasons[year]["Standings GID"];
  
  const properties = await googleJsonToObjStats(`SELECT A,B`, yearId, yearGid);
  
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
  
 const row = {
  "year": year,
  "finish": finish,
  "logo": headshot,
  "name": playerName,
  "team": team,
  "short": abr,
  "record": record,
  "pf": pf,
  "pa": pa,
  "drecord": drecord
};
  
return row;
  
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
function insertTableRows(data){
  var table = "";
  var i = 0;
  for(var [year,row] of Object.entries(data)){
    
    if(i%2){
      table += "<tr class='alt'>"
      } else {
        table += "<tr>"
      }
    table += `<td>${row.year}</td>`;
    table += `<td class='name'><span><img class='logo' src='${row.logo}' alt='player headshot'/>`;
    table += `${row.name}&nbsp;<span class='short'>${row.short}</span></span></td>`;
    table += `<td>${row.finish}</td>`;
    table += `<td>${row.record}</td>`;
    table += `<td>${row.pf}</td>`;
    table += `<td class="pa">${row.pa}</td>`;
    table += `<td class="drecord">${row.drecord}</td></tr>`;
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
  
  const awardName = "Owner of the Year";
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
async function buildDetailsHTML(year, votes){
  
  let seasons = await googleJsonToObj(`SELECT *`, "1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4");
  let teams = await googleJsonToObj(`SELECT *`, "1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY");
  let owners = await googleJsonToObj(`SELECT *`, "10cqIJpoWFq-5iu2k4rvHdmuyX7uCIZgMXiccoc5PYWc");
  
  const table = {};
  
  for (const [name, playerData] of Object.entries(votes)) {
    
    table[name] = await getOwnerData(year, name, owners, seasons, teams);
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
  var winnerFinish;
  var winnerHeadshot;
  var winnerTeam;
  var winnerVotes;
  
  for(var [name,row] of Object.entries(data)){
    votes = row.votes;
    if(i == -1){
      winnerName = name;
      winnerFinish = row.finish;
      winnerHeadshot = row.logo;
      winnerTeam = row.team
      winnerVotes = votes;
      winnerTable += `<tr><td>${row.finish}</td>`;
      winnerTable += `<td>${row.record}</td>`;
      winnerTable += `<td>${row.pf}</td>`;
      winnerTable += `<td class="pa">${row.pa}</td>`;
      winnerTable += `<td class="drecord">${row.drecord}</td></tr>`;
    } else {
      let rank = getOrdinal(i+2);
      if(!i%2){
      table += "<tr>"
      } else {
        table += "<tr class='alt'>"
      }
      table += `<td>${rank}</td>`;
      table += `<td class='name'><span><img class='logo' src='${row.logo}' alt='player headshot'/>`;
      if(votes > 0){ table += `${row.name} (${votes})&nbsp;<span class='short'>${row.short}</span></span></td>`;
      } else { table += `${row.name}&nbsp;<span class='short'>${row.short}</span></span></td>`;
      }
      
      table += `<td>${row.finish}</td>`;
      table += `<td>${row.record}</td>`;
      table += `<td>${row.pf}</td>`;
      table += `<td class="pa">${row.pa}</td>`;
      table += `<td class="drecord">${row.drecord}</td></tr>`;
    }
    i++;
  }
  let e = document.getElementById("logo");
  e.src = winnerHeadshot ? winnerHeadshot: "https://lh3.googleusercontent.com/d/17i8-h8BjwSx1Jjt9zHl9RxXokGI1pqHJ";
  e = document.getElementById("winnerName");
  e.innerHTML = winnerName;
  e = document.getElementById("winnerTeams");
  e.innerHTML = winnerTeam;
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
  let year = e.value;
  e = document.getElementById("reg");
  e.classList.add("left-option");
  e.classList.remove("left-option-active");
  e = document.getElementById('fin');
  e.classList.add("right-option-active");
  e.classList.remove("right-option");
  
  e = document.getElementById("headline");
  e.innerHTML = `LOB Owner of the Year ${year}`;
  
  e = document.getElementById("award");
  e.classList.add("hidden");
  e = document.getElementById("awardYear");
  e.classList.add("hidden");
  e = document.getElementById("loading");
  e.classList.remove("hidden");
  
  votes = Object.fromEntries(
    Object.entries(await getDetails(year)).sort(([, a], [, b]) => b.score - a.score)
  );
  
  table = await buildDetailsHTML(year, votes);
  
  insertDetails(table);
  
  e = document.getElementById("loading");
  e.classList.add("hidden");
  e = document.getElementById("awardYear");
  e.classList.remove("hidden");
  onResize();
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
  g.innerHTML = "LOB Owner of the Year";
  
}
function onResize() {
  // Your code to handle screen width change goes here
  
 if(window.innerWidth < 900){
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
      if(th.innerHTML.indexOf('Finish') > -1){
        th.innerHTML = 'Fin' + suf;
      } else if(th.innerHTML.indexOf('Record') === 0){ 
        th.innerHTML = 'Rec' + suf;
      } else if(th.innerHTML.indexOf('Points For') > -1){
        th.innerHTML = 'PF' + suf;
      } else
      if(th.innerHTML.indexOf('Points Against') > -1){
        th.innerHTML = 'PA' + suf;
      } else
      if(th.innerHTML.indexOf('Div Record') > -1){
        th.innerHTML = 'DivRec' + suf;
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
      if(th.innerHTML.indexOf('Fin') > -1){
        th.innerHTML = 'Finish' + suf;
      } else if(th.innerHTML.indexOf('PF') > -1){
        th.innerHTML = 'Points For' + suf;
      } else if(th.innerHTML.indexOf('Rec') == 0){
        th.innerHTML = 'Record' + suf;
      } else
      if(th.innerHTML.indexOf('PA') > -1){
        th.innerHTML = 'Points Allowed' + suf;
      } else 
      if(th.innerHTML.indexOf('DivRec') > -1){
        th.innerHTML = 'Div Record' + suf;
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
  
  let years = await getOotYData();
  
  table = await buildTable(years, seasons, teams);
  
  insertYears(years);
  insertTableRows(table);
}
window.addEventListener('resize', onResize);
go();