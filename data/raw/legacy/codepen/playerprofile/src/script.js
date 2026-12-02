let globalError = false;
loading("Loading Content...", "loading");
loading("Loading Content...", "loading-pb");
loading("Loading Content...", "loading-score");
let teams;
loading("Loading Teams...", "loading");
googleJsonToObj("SELECT *", "1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY")
  .then((data) => {
    teams = data;
    for(let short of Object.values(data)){
    teams[short["Short Code"]] = short;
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

function addOption(selectElement, text, value) {
  var option = document.createElement('option');
  option.text = text;
  option.value = value;
  const existingOption = Array.from(selectElement.options).find(option => option.text === text);
  if(existingOption){
    if(existingOption.value === value)
      return;
    existingOption.value = value;
    return;
  }
  selectElement.append(option);
}
function filterTeam(){
  let selectElement = document.getElementById('teamsZ');
  let selectedValue = selectElement.value;
  
  let e = document.getElementById("windowsize");
  
  if(e.className.indexOf('hidden') > -1 || e.getAttribute("smallpage") == 2){
  
  let table = document.getElementById("table");
  let thead = table.querySelector('thead');
  thead.querySelectorAll('th').forEach(th => {
    if(th.getAttribute('label') != selectedValue && th.getAttribute('smallpage') == 2 ){
      th.classList.add('hidden');
    } else if(th.getAttribute('smallpage') == 2){
      th.classList.remove('hidden');
    }
  });
  let tbody = table.querySelector('tbody');
  tbody.querySelectorAll('td').forEach(td => {
    if(td.getAttribute('label') != selectedValue && td.getAttribute('smallpage') == 2 ){
      td.classList.add('hidden');
    } else if(td.getAttribute('smallpage') == 2){
      td.classList.remove('hidden');
    }
  });
  }
}
function filterYear(){
  let selectElement = document.getElementById('years');
  let selectedValue = parseInt(selectElement.value);
  
  let e = document.getElementById("windowsize");
  
  if(e.className.indexOf('hidden') > -1 || e.getAttribute("smallpage") == 3){
  
  let table = document.getElementById("table");
  let thead = table.querySelector('thead');
  thead.querySelectorAll('th').forEach(th => {
    if(th.getAttribute('label') != selectedValue && th.getAttribute('smallpage') == 3 ){
      th.classList.add('hidden');
    } else if(th.getAttribute('smallpage') == 3){
      th.classList.remove('hidden');
    }
  });
  var tbody = table.querySelector('tbody');
  tbody.querySelectorAll('td').forEach(td => {
    if(td.getAttribute('label') != selectedValue && td.getAttribute('smallpage') == 3 ){
      td.classList.add('hidden');
    } else if(td.getAttribute('smallpage') == 3){
      td.classList.remove('hidden');
    }
  });
  }
}

function onResize() {
  
  let e = document.getElementById('windowsize');
  let value = parseInt(e.getAttribute('smallpage'));
  let table = document.getElementById("table");
  let thead = table.querySelector('thead');
  let tbody = table.querySelector('tbody');
  
 if(window.innerWidth < 900){
  e.className = '';
  let label;
  switch(value){
    case 1:
      label = null;
      break;
    case 2:
      label = document.getElementById('teamsZ').value;
      break;
    case 3:
      label = document.getElementById('years').value;
      break;
  }
  
  thead.querySelectorAll('th').forEach(th => {
    if(th.getAttribute('smallpage') == 0 || th.getAttribute('smallpage') == value ){
      if(th.getAttribute('label') == label){
        th.classList.remove("hidden");
      }
      
    } else {
      th.classList.add('hidden');
    }
  });
  
  tbody.querySelectorAll('td').forEach(td => {
    if(td.getAttribute('smallpage') == 0 || td.getAttribute('smallpage') == value){
      if(td.getAttribute('label') == label){
        td.classList.remove("hidden");
      }
    } else {
      td.classList.add("hidden");
    }
  }); 
 } else {
   
  e.classList.add('hidden');
   
  
  thead.querySelectorAll('th').forEach(th => {
    th.classList.remove("hidden");
  });
  
  tbody.querySelectorAll('td').forEach(td => {
    td.classList.remove("hidden");
  }); 
//filterYear();
filterTeam();
 }
  
 if(window.innerWidth < 507){
   setShortHeaders();
 } else {
   setLongHeaders();
 }
}

function setShortHeaders(){
  var table = document.getElementById("table");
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
    } else if(th.innerHTML.indexOf('Rank') > -1 && th.innerHTML.indexOf('PosRank') == -1){
      th.innerHTML = 'Rnk' + suf;
    }
    if(th.innerHTML.indexOf('PosRank') > -1){
      th.innerHTML = 'PsRnk' + suf;
    }
  });
}

function setLongHeaders(){
  var table = document.getElementById("table");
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
function toggleColumns(e){
  let value = parseInt(e.getAttribute('smallpage'));
  
  switch(value){
    case 1:
      value = 2;
  e.setAttribute('smallpage',value);
      break;
    case 2:
      value = 1;
      e.setAttribute('smallpage',value);
      break;
    case 3:
      value = 1;
      e.setAttribute('smallpage',value);
      break;
  }
  onResize();
}

function searchItems() {
  
  let input = document.getElementById("searchInput");
  let filter = input.value.toUpperCase();
  input = document.getElementById("positions");
  let POS = input.value.toUpperCase();
  let table = document.getElementById("table");
  let tr = table.getElementsByTagName("tr");
  let page;
  let lastPage;
  let n = 0;
  let b = 0;
  // Loop through all table rows, and hide those who don't match the search query
  for (let i = 0; i < tr.length; i++) {
    page = ~~((n) / 20) + 1;
    let te = tr[i].getElementsByTagName("td")[0];
    let td = tr[i].getElementsByTagName("td")[1];
    if (te && td) {
      let txtValue = td.textContent || td.innerText;
      let posValue = te.textContent || te.innerText;
      if ((txtValue.toUpperCase().indexOf(filter) > -1 || filter == "") && (posValue.toUpperCase().indexOf(POS) > -1 || POS == "")) {
        if (n >= 20) {
          tr[i].classList.add("hidden");
          tr[i].setAttribute("page", page);
          lastPage = page;
          n++;
        } else {
        if(b%2)
            tr[i].className = 'alt';
         else
            tr[i].className = '';
          tr[i].setAttribute("page", page);
          lastPage = page;
          n++;
          b++;
        } 
      } else {
        tr[i].classList.add("hidden");
        tr[i].setAttribute("page", 0);
      }
    }
  }
  updatePageButtons(lastPage);
  
}

const getCellValue = (tr, idx) => tr.children[idx].innerText || tr.children[idx].textContent;

const comparer = (idx, asc) => (a, b) => ((v1, v2) =>
                                          v1 !== '' && v2 !== '' && !isNaN(v1) && !isNaN(v2) ? v1 - v2 : v1.toString().localeCompare(v2)
                                         )(getCellValue(asc ? a : b, idx), getCellValue(asc ? b : a, idx));

    
function sortCol(th) {
  
  var n = 0;
  var page;

  table = th.closest('table');
  const tbody = table.querySelector('tbody');

  const rows = Array.from(tbody.querySelectorAll('tr'));

  var column = th.cellIndex;
  // Sort rows with a custom comparison function
  if(column < 2){
  rows.sort((a, b) => {
    const valueA = a.children[column].textContent.trim().toLowerCase(); // Get and normalize cell text
    const valueB = b.children[column].textContent.trim().toLowerCase();

    // Special handling for "--": place it at the end regardless of other values
    if (valueA === '--') {
      return 1;
    } else if (valueB === '--') {
      return -1;
    }

    // Descending sort for other values
    if(th.asc)
      return valueB.localeCompare(valueA); // Use localeCompare for case-insensitive sort
    else
      return valueA.localeCompare(valueB); // Use localeCompare for case-insensitive sort
  });
  } else {
    rows.sort((a, b) => {
    const valueA = a.children[column].textContent; // Get and normalize cell text
    const valueB = b.children[column].textContent;

    // Special handling for "--": place it at the end regardless of other values
    if (valueA === '--') {
      return 1;
    } else if (valueB === '--') {
      return -1;
    }

    // Descending sort for other values
    if(th.asc)
      return valueB - valueA;
    else return valueA - valueB;// Use localeCompare for case-insensitive sort
  });
  }
  // Update row classes and page attributes
  rows.forEach((tr, i) => {
    page = ~~(i / 20) + 1;
    if (i % 2 === 0 && i < 20) {
      tr.className = '';
    } else if (i % 2 === 1 && i < 20) {
      tr.className = 'alt';
    } else if (i % 2 === 0 && i >= 20) {
      tr.className = 'hidden';
    } else {
      tr.className = 'alt hidden';
    }
    tr.setAttribute("page", page);
    tbody.appendChild(tr);
    n++;
  });

  // Update sort indicator (optional)
  const sortDirection = th.asc = !th.asc; // Toggle sort direction
  const sortIcon = th.querySelector('span');
  if (sortIcon) {
    sortIcon.innerHTML = sortDirection ? '▲' : '▼';
  }

  searchItems();
}

function updatePageButtons(page) {

  var firstPage = document.getElementById("first");
  var currPage = document.getElementById("curr");
  var lastPage = document.getElementById("last");

  firstPage.innerHTML = 1;
  currPage.innerHTML = 1;
  lastPage.innerHTML = page;

}

function showPage(button) {

  var n = 0;
  page = button.innerHTML;
  table = document.getElementById("table");
  const tbody = table.querySelector('tbody');
  Array.from(tbody.querySelectorAll('tr'))
    .forEach(tr => {
    if (n % 2 == 0 && tr.getAttribute("page") == page)
      tr.className = '';
    else if (n % 2 == 1 && tr.getAttribute("page") == page)
      tr.className = 'alt';
    else if (n % 2 == 0 && tr.getAttribute("page") != page)
      tr.className = 'hidden';
    else
      tr.className = 'alt hidden';
    n++;
    tbody.appendChild(tr)
  });
  var active = document.getElementById("curr");
  active.innerHTML = page;
}

function showPrevPage() {

  var button = document.getElementById("curr");
  var n = 0;
  page = parseInt(button.innerHTML) - 1;

  if (page > 0) {
    table = document.getElementById("table");
    const tbody = table.querySelector('tbody');
    Array.from(tbody.querySelectorAll('tr'))
      .forEach(tr => {
      if (n % 2 == 0 && tr.getAttribute("page") == page)
        tr.className = '';
      else if (n % 2 == 1 && tr.getAttribute("page") == page)
        tr.className = 'alt';
      else if (n % 2 == 0 && tr.getAttribute("page") != page)
        tr.className = 'hidden';
      else
        tr.className = 'alt hidden';
      n++;
      tbody.appendChild(tr)
    });
    button.innerHTML = page;
  }
}

function showNextPage() {

  var button = document.getElementById("curr");
  var n = 0;
  var page = parseInt(button.innerHTML) + 1;

  var lastPage = document.getElementById("last").innerHTML;

  if (page <= lastPage) {
    table = document.getElementById("table");
    var tbody = table.querySelector('tbody');
    Array.from(tbody.querySelectorAll('tr'))
      .forEach(tr => {
      if (n % 2 == 0 && tr.getAttribute("page") == page)
        tr.className = '';
      else if (n % 2 == 1 && tr.getAttribute("page") == page)
        tr.className = 'alt';
      else if (n % 2 == 0 && tr.getAttribute("page") != page)
        tr.className = 'hidden';
      else
        tr.className = 'alt hidden';
      n++;
      tbody.appendChild(tr)
    });
    button.innerHTML = page;
  }
}
function insertPlayerDetails(stats){
  
  document.getElementById("headshot").src = stats.headshot ? stats.headshot: "https://lh3.googleusercontent.com/d/17i8-h8BjwSx1Jjt9zHl9RxXokGI1pqHJ";
  
  let playername = document.getElementById("playername");
      if(playername)
        playername.textContent = stats.name;
      document.getElementById("pos").textContent = stats.position;
  
  let mySelect = document.getElementById('teamsZ');
  
  let teamsString = stats.teams;
  
  if(!stats.teams)
    teamsString = "";
  
  let teamSplit = teamsString.split('|');
  
  let teamArr = new Array();
  
  for(let team of teamSplit){
    
    team = team.trim();
    if(teams[team]){
      teamArr.push(team);

      addOption(mySelect, teams[team]["Name"], teams[team]["Short Code"]);
    }
  }
  
  let teaminfo = document.createElement("p");
  teaminfo.textContent = teamArr.join(', ');
  document.getElementById("playerinfo").appendChild(teaminfo);
  let awards;
  if(!stats.awards)
    stats.awards = "";
  let awardString = stats.awards;
  awards = awardString.split('|');
   
  let awardObj = {};
  
  for(let award of awards){
    if(!award)
      continue;
    award = award.trim();
    
    let split = award.split(' ');
    
    let year = split.shift();
    
    let awardName = split.join(' ')
    
    if(!awardObj[awardName]){
      awardObj[awardName] = {
        "awardName" : awardName,
        "year" : [ year ],
        "count" : 1         };
    } else {
      awardObj[awardName].year.push(year);
      awardObj[awardName].count += 1;
    }
    
  }
  
  let awardBox = document.getElementById("awards");
  
  for(let award of Object.values(awardObj)){
      
      let awardBadge = document.createElement("div");
  awardBadge.className = "badge";
      let awardDiv = document.createElement("div");
  awardDiv.className = "award";
      let divSpan = document.createElement("span");
    divSpan.textContent = `${award.awardName} (x${award.count})`;
    awardDiv.appendChild(divSpan);
    awardBadge.appendChild(awardDiv);
    awardDiv = document.createElement("div");
    awardDiv.className = "year gray";
    divSpan = document.createElement("span");
    divSpan.textContent = award["year"].join(', ');
    awardDiv.appendChild(divSpan);
    awardBadge.appendChild(awardDiv);
    
    awardBox.appendChild(awardBadge);
  }
  let points = document.getElementById("points");
  if(teamsString){
    
    let ul = document.createElement("ul");
    let li = document.createElement("li");
    li.textContent = `Total Points: ${stats.points}`;
    ul.appendChild(li);
    li = document.createElement("li");
    li.textContent = `Rank (Pos): ${stats.rank} (${stats.posrank})`;
    ul.appendChild(li);
    li = document.createElement("li");
    li.textContent = `W/L Record: ${stats.wins}-${stats.losses}`;
    ul.appendChild(li);
    
    points.appendChild(ul);
    
    loading("Done!","loading-pb", false);
  
    let pbBox = document.getElementById("personalbests");
    ul = document.createElement("ul");
    li = document.createElement("li");
    li.className = "pb";
    li.textContent = `Highest Score: ${stats.hiscore}`;
    ul.appendChild(li);
  
    li = document.createElement("li");
    li.textContent = `Week ${stats.hiweek} ${stats.hiyear}`;
    ul.appendChild(li);
  
    li = document.createElement("li");
    if(stats.hiawayhome == 'true')
      li.innerHTML = `<b>${teams[stats.hiawayteam]["Abbreviation"]}</b> vs. ${teams[stats.hihometeam]["Abbreviation"]}`;
  else
    li.innerHTML = `${teams[stats.hiawayteam]["Abbreviation"]} vs. <b>${teams[stats.hihometeam]["Abbreviation"]}</b>`;
    ul.appendChild(li);
  pbBox.appendChild(ul);
  
    ul = document.createElement("ul");
    li = document.createElement("li");
    li.className = "pb";
    li.textContent = `Lowest Score: ${stats.loscore}`;
    ul.appendChild(li);
  
    li = document.createElement("li");
    li.textContent = `Week ${stats.loweek} ${stats.loyear}`;
    ul.appendChild(li);
  
    li = document.createElement("li");
    if(stats.loawayhome == 'true')
      li.innerHTML = `<b>${teams[stats.loawayteam]["Abbreviation"]}</b> vs. ${teams[stats.lohometeam]["Abbreviation"]}`;
  else
    li.innerHTML = `${teams[stats.loawayteam]["Abbreviation"]} vs. <b>${teams[stats.lohometeam]["Abbreviation"]}</b>`;
    ul.appendChild(li);
  pbBox.appendChild(ul);
  
    ul = document.createElement("ul");
    li = document.createElement("li");
    li.className = "pb";
    li.textContent = `First Start: ${stats.firstscore}`;
    ul.appendChild(li);
  
    li = document.createElement("li");
    li.textContent = `Week ${stats.firstweek} ${stats.firstyear}`;
    ul.appendChild(li);
  
    li = document.createElement("li");
    if(stats.firstawayhome == 'true')
      li.innerHTML = `<b>${teams[stats.firstawayteam]["Abbreviation"]}</b> vs. ${teams[stats.firsthometeam]["Abbreviation"]}`;
  else
    li.innerHTML = `${teams[stats.firstawayteam]["Abbreviation"]} vs. <b>${teams[stats.firsthometeam]["Abbreviation"]}</b>`;
    ul.appendChild(li);
  pbBox.appendChild(ul);
  } else {
     let ul = document.createElement("ul");
    let li = document.createElement("li");
    li.textContent = `Total Points: NA`;
    ul.appendChild(li);
    li = document.createElement("li");
    li.textContent = `Rank (Pos): NA`;
    ul.appendChild(li);
    li = document.createElement("li");
    li.textContent = `W/L Record: NA`;
    ul.appendChild(li);
    
    points.appendChild(ul);
    
    loading("Done!","loading-pb", false);
  
    let pbBox = document.getElementById("personalbests");
    ul = document.createElement("ul");
    li = document.createElement("li");
    li.className = "pb";
    li.textContent = "Player has never appeared in an LOB Regular Season Game";
    ul.appendChild(li);
    pbBox.appendChild(ul);
  }
}
function insertPlayers(name){
  let e = document.getElementById("playername");
  let sorted = Object.values(players).sort((a, b) => a["Name"].localeCompare(b["Name"]));

  let select = document.createElement("select");
  select.onchange = function() {
    loadContent(select);   
  };
  
  select.className = 'player-select';
  
  for(let player of sorted){   
    addOption(select, player["Name"], player["Name"]);    
  }
  
  select.value = name;

  e.replaceWith(select);           
}
async function loadContent(e){
  
  const playerName = e.value;
  
  let deleteMe = document.getElementById('table');
  deleteMe.remove();
  
  loading(`Loading ${playerName} Career Scores...`,"loading-score");
  
 deleteMe = document.getElementById('teamsZ');
  deleteMe.innerHTML = "";
  
  deleteMe = document.getElementById('playerinfo').querySelector('p');
  deleteMe.remove();
  
  deleteMe = document.getElementById('awards');
  deleteMe.innerHTML = "";
  
  deleteMe = document.getElementById('points');
  deleteMe.innerHTML = "";
  
  for (let deleteMe of document.getElementById('personalbests').querySelectorAll('ul'))
  deleteMe.remove();
  
  loading(`Loading ${playerName} Personal Bests...`,"loading");
  
  let scores;
  
  loading(`Loading ${playerName} Career Scores...`,"loading");
  try {
    scores = await googleJsonToObj("SELECT A,B", players[playerName]["ID"]);
    loading(`Loaded ${playerName} Career Scores!`,"loading");
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  let stats;
  loading(`Loading ${playerName} Career Stats...`,"loading");
  try {
    stats = await googleJsonToObjStats("SELECT A,B", players[playerName]["ID"],players[playerName]["Stats GID"]);
    loading(`Loaded ${playerName} Career Stats!`,"loading");
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  loading(`Inserting ${playerName} Details...`,"loading");
  try {
    await insertPlayerDetails(stats);
    loading(`Inserted ${playerName} Details!`,"loading", false);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  try {
   await insertTable(playerName);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading-score", false, true);
  }
}
async function insertTable(playerName){
    
  let data;
  
  try{
    loading(`Loading ${playerName} Career Scores...`,"loading-score");
    data = await googleJsonToObj("SELECT *", players[playerName]["ID"]);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading-score", false, true);
  }
 
  let table = document.createElement("table");
  table.id = "table";
  table.className = "playerTable";
  let thead = document.createElement("thead");
  let tr = document.createElement("tr");
  tr.className = "hed1"
  
  let th = document.createElement("th");
  th.colSpan = 1;
  th.setAttribute("smallpage",0);
  tr.appendChild(th);
  
  th = document.createElement("th");
  th.colSpan = 5;
  th.setAttribute("smallpage",1);
  th.textContent = "Alltime Stats";
  tr.appendChild(th);
  
  let shorts = teams;
  let header;
  let teamFlag = false;
  let yearFlag = false;
  
  for(let short of Object.values(teams)){
    shorts[short["Short Code"]] = teams;
  }
  
  let keys;
  
  for(let row of Object.values(data)){
    let okeys = Object.keys(row);
    if(!keys || okeys.length > keys.length)
      keys = okeys;
  }
  
  for(let key of keys){
    
    let split = key.split(' ');
    
    if(split.length > 1){
      
      if(shorts[split[0]] && split[0] != header) {
        
        th = document.createElement("th");
        th.setAttribute("label",split[0]);
        if(teamFlag)
          th.classList.add("hidden");
        th.colSpan = 5;
        th.setAttribute("smallpage",2);
        th.textContent = `${split[0]} Stats`
        tr.appendChild(th);
          
        
        
        teamFlag = true;
        header = split[0];
    } else if(seasons[split[0]] && split[0] != header ){
        th = document.createElement("th");
      th.setAttribute("label",split[0]);
        if(yearFlag)
          th.classList.add("hidden");
        
        th.colSpan = 5;
        th.setAttribute("smallpage",3);
        th.textContent = `${split[0]} Stats`
        tr.appendChild(th);
      
        yearFlag = true;
        header = split[0];
      }
    }
  }
  
  thead.appendChild(tr);
  tr = document.createElement("tr");
  tr.className = "hed2";
  header = 0;
  yearFlag = false;
  teamFlag = false;
  let i = 0;
  
  for(let key of keys){
    
    th = document.createElement("th");
    let split = key.split(' ');
    
    if(split.length < 2){
      
      switch(i){
        case 0:
          th.classList.add("playerName");
          th.setAttribute("smallpage",0);
          break;
        default:
          th.classList.add("num");
          th.setAttribute("smallpage",1);  
      }
      
      th.innerHTML = `${split[0]}<span></span>`;
      
    } else {
      if(shorts[split[0]]){
                      
        if(header && split[0] != header)
          teamFlag = true;
        
        th.setAttribute("smallpage",2);
        
        th.setAttribute("label",split[0]);
        
        th.innerHTML = `${split[1]}<span></span>`;
        th.setAttribute('onclick', "sortCol(this)");
        if(teamFlag)
          th.classList.add("hidden");
        else
          header = split[0];

        th.classList.add("num");
        
      } else if (seasons[split[0]] ) {
        th.setAttribute("smallpage",3);
        th.setAttribute("label",split[0]);
        if(!isNaN(parseInt(header)) && split[0] != header)
          yearFlag = true;
        
        if(yearFlag)
          th.classList.add("hidden");
        else
          header = split[0];
        th.innerHTML = `${split[1]}<span></span>`;
        th.setAttribute('onclick', "sortCol(this)");
        
      }
    }
    tr.appendChild(th);
    i++;
  }
  
  thead.appendChild(tr);
  table.appendChild(thead);
  
  let tbody = document.createElement("tbody");
  tbody.setAttribute("page",1);
  
  let td;
  let page;
  let n = 0;
  
  
  for(let [year, row] of Object.entries(data)){
    header = 0;
    yearFlag = false;
    teamFlag = false; 
    tr = document.createElement("tr");
    page = ~~(n / 20) + 1;
    
    tr.setAttribute("page",page);
    if (n % 2)
      tr.classList.add("alt");
    if (n >= 20)
      tr.classList.add("hidden");
    n++;
    let i = 0;
    for( let key of keys){
      let cell;
      if(row[key])
        cell = row[key];
      else
        cell = null;
      td = document.createElement("td");
      
      let value = cell === null ? '--' : cell;
      value = value % 1 ? Math.round(value * 100)/100 : value;
      let split = key.split(' ');
      
      switch(i){
        case 0:
          td.classList.add("playerName");
          td.innerHTML = `<span>${value}</span>`;
          td.setAttribute("smallpage",0);
          break;
        default:
          if(split[0] == "Points" || split[1] == "Points")
            td.classList.add("score");
          td.classList.add("num");
          td.textContent = value;
          td.setAttribute("smallpage",1);
      } 
      
      if(split.length > 1){
        
        if(shorts[split[0]] ){
          if(header && split[0] != header)
            teamFlag = true;
          
          td.setAttribute("smallpage",2);
         td.setAttribute("label",split[0]);
          if(teamFlag)
            td.classList.add("hidden");
          else
            header = split[0];
          
        } else if (seasons[split[0]] ) {
          
          if(!isNaN(parseInt(header)) && split[0] != header)
            yearFlag = true;
          
          td.setAttribute("smallpage",3);
       td.setAttribute("label",split[0]);
          
          if(yearFlag)
            td.classList.add("hidden");
          else
            header = split[0];
          
        }
      }
      tr.appendChild(td);
      i++;
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  
  loading(`Done!`,"loading-score", false);
  
  if(!data["Alltime"]["Starts"]){
    loading('No Data!',"loading-score");
    table.classList.add("hidden");
  }
  
  document.getElementById("json").appendChild(table);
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
async function go(){
  
  while( !teams || !seasons || !players){
  await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  const playerName = "Aaron Rodgers";

  let scores;
  
  loading(`Loading ${playerName} Career Scores...`,"loading");
  try {
    scores = await googleJsonToObj("SELECT A,B", players[playerName]["ID"]);
    loading(`Loaded ${playerName} Career Scores!`,"loading");
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  let stats;
  loading(`Loading ${playerName} Career Stats...`,"loading");
  try {
    stats = await googleJsonToObjStats("SELECT A,B", players[playerName]["ID"],players[playerName]["Stats GID"]);
    loading(`Loaded ${playerName} Career Stats!`,"loading");
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  loading(`Inserting ${playerName} Details...`,"loading");
  try {
    await insertPlayerDetails(stats);
    loading(`Inserted ${playerName} Details!`,"loading", false);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  try {
   await insertTable(playerName);
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading-score", false, true);
  }
  insertPlayers(playerName);
}
window.addEventListener('resize', onResize);
go();