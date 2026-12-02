let globalError = false;
loading("Loading Content", "loading");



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
async function buildDraftLog(year,id,gid){
 

  let teams;
  try {
    loading("Loading Teams...", "loading");
    teams = await googleJsonToObj(`SELECT *`, "1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY");
    for(let team of Object.values(teams)){
      teams[team["Short Code"]] = team;
    } 
  } catch (error){
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Teams!","loading");
  let players;
  try {
    loading("Loading Players...","loading");
    players = await googleJsonToObj(`SELECT *`,"1Ymgh8zdDIAStSANGvh2FEH2wQAcMZmVK704BFZUSOp4");
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Players!","loading");
  let seasonScores;
  try {
    loading(`Loading ${year} Season Results...`,"loading");
    seasonScores = await googleJsonToObj(`SELECT *`,id,0,false,1,"B");
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Results!","loading");
  let seasonStandings;
  try {
    loading(`Loading ${year} Season Standings...`,"loading");
    seasonStandings = await googleJsonToObj(`SELECT A,B`,id,gid,true);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading(`Loaded ${year} Season Standings!`,"loading");
  let transactions;
  try {
  loading("Loading Transactions...","loading");
  transactions = await googleJsonToObj(`SELECT * WHERE C <= ${year}`,"19heyNbqTXKXR7pYh8mB0PShnIcjp9AFRRXOR2ppRmaY");
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Loaded Transactions!","loading");
  loading("Building Tables...","loading");
  let e = document.getElementById("drafts");
  
  let flag = false;
  
  let div,table,thead,tr,th,tbody,td;
  
  let diva = seasonStandings["diva"].split('|');
  let divb = seasonStandings["divb"].split('|');
  
  let yearTeams = [...diva, ...divb];
  
  for(let shortCode of yearTeams){
    let team = teams[shortCode]["Name"];
    let cash = getTeamCash(team, transactions, year);
    
    let keeperCash = 0;
    let draftCash = 0;
    let keeperPoints = 0;
    let draftPoints = 0;
    
    div = document.createElement("div");
    div.classList.add("draft");
    
    table = document.createElement("table");
    table.classList.add("playerTable");
    thead = document.createElement("thead");
    
    tr = document.createElement("tr");
    tr.classList.add("hed1");
    
    th = document.createElement("th");
    th.colSpan = 4;
    th.textContent = `${team} - Starting Cash $${cash}`;
    
    tr.appendChild(th);
    thead.appendChild(tr);
    
    tr = document.createElement("tr");
    tr.classList.add("hed2");
    
    th = document.createElement("th");
    th.classList.add("pos");
    th.textContent = "POS";
    tr.appendChild(th);
    
    th = document.createElement("th");
    th.classList.add("name");
    th.textContent = "Player Name";
    tr.appendChild(th);
    
    th = document.createElement("th");
    th.classList.add("cost");
    th.textContent = "Cost";
    tr.appendChild(th);
    
    th = document.createElement("th");
    th.classList.add("score");
    th.textContent = "Points";
    tr.appendChild(th);
    
    thead.appendChild(tr);
    
    table.appendChild(thead);
    tbody = document.createElement("tbody");
    
    let i = 0;
    for(let row of Object.values(transactions)){
      
      if(row["party a"] == team && (row["party b"] == "Keeper" || row["party b"] == "Auction" || row["party b"] == "Rookie") && row["year"] == year){
        
        tr = document.createElement("tr");
        if(i%2)
          tr.classList.add("alt");
        
        if(row["party b"] == "Keeper"){
          tr.classList.add("keeper");
          keeperCash = [row["party a cash"]] && !isNaN(parseInt(row["party a cash"])) ? keeperCash + parseInt(row["party a cash"]) : keeperCash;
          keeperPoints = seasonScores[row["party b players"]] && !isNaN(parseInt(seasonScores[row["party b players"]][`${teams[team]["Short Code"]} Points`])) ? keeperPoints + parseInt(seasonScores[row["party b players"]][`${teams[team]["Short Code"]} Points`]) : keeperPoints;
        } else if(row["party b"] == "Rookie"){
          tr.classList.add("rookie");
          keeperCash = [row["party a cash"]] && !isNaN(parseInt(row["party a cash"])) ? keeperCash + parseInt(row["party a cash"]) : keeperCash;
          if(keeperCash == 0) tr.classList.add("cut")
          keeperPoints = seasonScores[row["party b players"]] && !isNaN(parseInt(seasonScores[row["party b players"]][`${teams[team]["Short Code"]} Points`])) ? keeperPoints + parseInt(seasonScores[row["party b players"]][`${teams[team]["Short Code"]} Points`]) : keeperPoints;
        } else {
          draftCash = [row["party a cash"]] && !isNaN(parseInt(row["party a cash"])) ? draftCash + parseInt(row["party a cash"]) : draftCash;
          draftPoints = seasonScores[row["party b players"]] && !isNaN(parseInt(seasonScores[row["party b players"]][`${teams[team]["Short Code"]} Points`])) ? draftPoints + parseInt(seasonScores[row["party b players"]][`${teams[team]["Short Code"]} Points`]) : draftPoints;
        }
        
        td = document.createElement("td");
        td.classList.add("pos");
        td.textContent = players[row["party b players"]]["Position"];
        tr.appendChild(td);
        
        td = document.createElement("td");
        td.classList.add("name");
        td.innerHTML = `<span><img class="logo" src="${players[row["party b players"]]["Headshot"]}" />${row["party b players"]}</span>`;
        tr.appendChild(td);
        
        td = document.createElement("td");
        td.classList.add("cost");
        td.textContent = [row["party a cash"]] && !isNaN(parseInt(row["party a cash"])) ? `$${row["party a cash"]}` : "$0";
        
        tr.appendChild(td);
        
        td = document.createElement("td");
        td.classList.add("score");
        td.textContent = seasonScores[row["party b players"]] && !isNaN(parseInt(seasonScores[row["party b players"]][`${teams[team]["Short Code"]} Points`])) ? seasonScores[row["party b players"]][`${teams[team]["Short Code"]} Points`] : 0;
        
        tr.appendChild(td);
        tbody.appendChild(tr);
        i++;
        
      }      
    }
    tr = document.createElement("tr");
    if(i%2)
      tr.classList.add("alt");

    td = document.createElement("td");
    td.classList.add("pos");
    td.textContent = "";
    tr.appendChild(td);

    td = document.createElement("td");
    td.classList.add("name");
    td.textContent = "Totals"
    tr.appendChild(td);

    td = document.createElement("td");
    td.classList.add("cost");
    td.innerHTML = `<span class="keeper">$${keeperCash}</span>/$${draftCash}`; 
    tr.appendChild(td);

    td = document.createElement("td");
    td.classList.add("score");
    td.innerHTML = `<span class="keeper">${keeperPoints}</span>/${draftPoints}`;

    tr.appendChild(td);
    tbody.appendChild(tr);
    table.appendChild(tbody);
    div.appendChild(table);
    
    e.appendChild(div);
  }
  
  tbody = document.getElementById("final-tbody");
  
  let i = 0;
  for(let row of Object.values(transactions)){
      if(row["party b"] != "Bank" && (row["party b"] != "Keeper" && row["party b"] != "Auction") && row["party b"] != "Rookie" && row["year"] == year){
        
        let cashA = row["party a cash"] ? `$${row["party a cash"]}` : "";
        let cashB = row["party b cash"] ? `$${row["party b cash"]}` : "";
        tr = document.createElement("tr");
        
        if(i%2)
          tr.classList.add("alt");
        
        td = document.createElement("td");
        td.classList.add("week");
        td.textContent = row["week"];
        tr.appendChild(td);
        
        td = document.createElement("td");
        td.classList.add("team");
        td.textContent = row["party a"];
        tr.appendChild(td);
        
        td = document.createElement("td");
        td.classList.add("players");
        td.textContent = row["party a players"];
        tr.appendChild(td);
        
        td = document.createElement("td");
        td.classList.add("picks");
        td.textContent = row["party a picks"];
        tr.appendChild(td);
        
        td = document.createElement("td");
        td.classList.add("cash");
        td.textContent = cashA;
        tr.appendChild(td);
        
        td = document.createElement("td");
        td.classList.add("team", "teamb");
        td.textContent = row["party b"];
        tr.appendChild(td);
        
        td = document.createElement("td");
        td.classList.add("players");
        td.textContent = row["party b players"];
        tr.appendChild(td);
        
        td = document.createElement("td");
        td.classList.add("picks");
        td.textContent = row["party b picks"];
        tr.appendChild(td);
        
        td = document.createElement("td");
        td.classList.add("cash");
        td.textContent = cashB;
        tr.appendChild(td);
        
        tbody.appendChild(tr);
        i++;
        flag = true;
      }
  }
  
  
  loading("Done!", "loading", false);
  
  let g = document.getElementById("trades");
  e.classList.remove("hidden");
  if(flag)
  g.classList.remove("hidden");
}
function getTeamCash(team, transactions, year){
  
  let cash = 0;
  
  for(let row of Object.values(transactions)){
    if(row["year"] < year || (row["year"] == year && row["week"] == -1)){ 
      if(row["party a"] == team){
        cash = row["party b cash"] && !isNaN(parseInt(row["party b cash"])) ? cash + row["party b cash"] : cash;
        cash = row["party a cash"] && !isNaN(parseInt(row["party a cash"])) ? cash - row["party a cash"] : cash;
      }
    }
  }
  return cash;
}
async function handleYearSelector(){
 
  let f = document.getElementById("yearSelector");
  let e = f.options[f.selectedIndex];
  let n = 0;
  let year = e.textContent;
  let id = e.value;
  let gid = e.getAttribute("gid");
  
  let g = document.getElementById("drafts");
  
  let h = document.getElementById("trades");
  
  let i = document.getElementById("final-tbody");
  
  g.classList.add("hidden");
  
  h.classList.add("hidden");
  
  g.innerHTML = "";
  i.innerHTML = "";
  
  updateHeadline(year);
    
  await buildDraftLog(year,id,gid);
}
async function googleJsonToObj(query, id, gid = 0, kvp = false, headers = 1, label = "A") {
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&gid=${gid}&tq=${query}&headers=${headers}`;

  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  let labels = new Array();
  let obj = {};
  
  if(kvp){
    for (let row of json.table.rows) {
      let key = row.c[0].v ? row.c[0].v : row.c[0].f;
      let value = row.c[1].v ? row.c[1].v : row.c[1].f;
      obj[key] = value;
    }
    return obj;
  } else {
    let i = 0;
    let labelNum = 0;
    for (let col of json.table.cols) {
      let flag = col.label ? true : false;
      if (flag || !headers) {
        labels[i] = headers ? col.label: col.id;
        if (col.id == label) labelNum = i;
      }
      i++;
    }
    let rowNum = 1;
    for (let row of json.table.rows) {
      let i = 0;
      let key = row.c[labelNum].v ? row.c[labelNum].v : row.c[labelNum].f;
      key = headers ? key : rowNum;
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
      rowNum++;
    }
    return obj;
  }
}
function addOption(selectElement, text, value, secondValue) {
  var option = document.createElement('option');
  option.text = text;
  option.value = value;
  option.setAttribute("gid",secondValue)
  selectElement.append(option);
  selectElement.selectedIndex = selectElement.options.length - 1;
}
function updateHeadline(year) {
  const e = document.getElementById('year');
  e.innerHTML = year;

  const f = document.getElementsByClassName("tab");

  for (let a of f) {
    a.href += `/${year}`;
  }
}
async function go(){
  
  let seasons;
  
  loading("Loading Seasons...","loading");
  try {
    seasons = await googleJsonToObj(`SELECT *`, "1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4")
  } catch (error) {
      loading(`Error loading object: ${error}`, "loading", false, true);
    }
  
  loading("Loaded Seasons!", "loading");
  
  let yearSelector = document.getElementById('yearSelector');
  let lastYear;
  
  for(let year of Object.values(seasons)){
   if(year["Year"] < 2013)
     continue; addOption(yearSelector,year["Year"],year["ID"],year["Standings GID"]);
  
    lastYear = year;
  }
  
  updateHeadline(lastYear["Year"]);
  
   await buildDraftLog(lastYear["Year"],lastYear["ID"],lastYear["Standings GID"]);
}
go();