async function getTeamData(teamName){
  const id = "1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY";
  const query = encodeURIComponent(`SELECT * WHERE A = "${teamName}" `);
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&tq=${query}&headers=1`;
  
  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  const teamId = json.table.rows[0].c[4].v;
  const teamGid = json.table.rows[0].c[6].v;
  
  return { "teamId": teamId,
           "teamGid": teamGid };
}
async function getTeamDetails(id, gid){
  
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&tq&gid=${gid}&headers=0`;
  
  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  const properties = {};
  
  json.table.rows.forEach(row => {
    properties[row.c[0].v] = row.c[1].v;
  });
  
  return properties;
}
async function buildTable(id){
  
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&tq&headers=1`;
  
  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  const headers = new Array({"name": null,"year": null,"team": null, "colSpan": 2, "headers": new Array("POS","Name")});
  headers.push({"name": "Alltime Stats", "year": null,"team": null,"colSpan": 5, "headers": new Array("Score","Starts","Avg","Rank","PosRank")});
  
  var colSpan = 0;
  var year = "";
  var labels = new Array();
  
  for (let i = 7; i < json.table.cols.length; i++){
    
    let header = json.table.cols[i].label;
    let newYear = header.split(" ")[0];
    let label = header.split(" ")[1];
    
    if(newYear != year){        
      if(year != ""){
        headers.push({"name": `${year} Stats`, "year": year, "team": null, "colSpan": colSpan, "headers":labels});
      }   
      labels = new Array();
      colSpan = 0;   
      year = newYear;
    }
    
    colSpan++;
    labels.push(label);
  }
  headers.push({"name": `${year} Stats`, "year": year, "team": null, "colSpan": colSpan, "headers":labels});
  
  var rowData = {};
  for(let row of json.table.rows){
    let name = row.c[1].v;
    let values = new Array();
    for(let cell of row.c){
      if(cell && cell.v) values.push(cell.v); else values.push(null);
    }
    
    rowData[name] = values;
  }
  console.log(headers)
  return { "headers": headers,
           "data": rowData };
}
async function getTeamOwner(stats){
  const id = "10cqIJpoWFq-5iu2k4rvHdmuyX7uCIZgMXiccoc5PYWc";
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&tq&headers=1`;
  
  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  for(row of json.table.rows){
    
    if(row.c[3] && row.c[3].v == stats["name"]){
      stats["currentOwner"] = row.c[0].v;
    }
    
    let awards = await getOwnerAwards(row.c[2].v, stats["name"]);
    
    if(awards) {
      stats["awards"] = stats["awards"] == "" ? awards : stats["awards"] + " | " + awards;
    }
  }
  
  return stats;
}
async function getOwnerAwards(id, name){
  const query = encodeURIComponent('SELECT A,B');
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&tq=${query}&headers=0`;
  
  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  var awards = "";
  
  if(!json.table.rows[3].c[1] || !json.table.rows[3].c[1].v){
    return "";
  }
  else if(!json.table.rows[2].c[1] || !json.table.rows[2].c[1]){
      return "";
  }
  else if(!json.table.rows[2].c[1].v){
      return "";
  }
  else if(json.table.rows[2].c[1].v.indexOf(name) == -1){
      return "";
  }
  else {
    
    for(award of json.table.rows[3].c[1].v.split("|")){
      
      let year = award.split(" ")[1];
      
      if(name == parseOwnershipHistory(year,json.table.rows[2].c[1].v))
        awards = awards == "" ? award : " | " + award;
    }
    return awards;
  }
  return "";
}
async function getBudget(stats){
  const teamName = stats["name"];
  const id = "19heyNbqTXKXR7pYh8mB0PShnIcjp9AFRRXOR2ppRmaY";
  const query = encodeURIComponent(`SELECT * WHERE D = "${teamName}" or H = "${teamName}" `);
  const url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&tq=${query}`;
  
  const response = await fetch(url);
  const data = await response.text();
  const jsonString = data.slice(47, -2);
  const json = JSON.parse(jsonString);
  
  var budget = 0;
  
  for(let row of json.table.rows){
    let teamA = row.c[3] ? row.c[3].v : null;
    let teamB = row.c[7] ? row.c[7].v : null;
    let cashA = row.c[5] ? parseInt(row.c[5].v) : 0;
    let cashB = row.c[9] ? parseInt(row.c[9].v) : 0;
    if(teamA == teamName){
      budget += cashB;
      budget -= cashA
    }
    if(teamB == teamName){
      budget += cashA;
      budget -= cashB;
    }
  }
  stats["budget"] = budget;
  
  return stats;
}
function addOption(selectElement, text, value) {
  var option = document.createElement('option');
  option.text = text;
  option.value = value;
  selectElement.append(option);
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
function filterYear(){
  var selectElement = document.getElementById('years');
  var selectedValue = selectElement.value;
  var table = document.getElementById("table");
  var thead = table.querySelector('thead');
  thead.querySelectorAll('th').forEach(th => {
    if(th.getAttribute('label') != selectedValue && th.getAttribute('smallpage') == 3 ){
      th.className = 'hidden';
    } else if(th.getAttribute('smallpage') == 3){
      th.className = '';
    }
  });
  var tbody = table.querySelector('tbody');
  tbody.querySelectorAll('td').forEach(td => {
    if(td.getAttribute('label') != selectedValue && td.getAttribute('smallpage') == 3 ){
      td.className = 'hidden';
    } else if(td.getAttribute('smallpage') == 3){
      td.className = '';
    }
  });
}

function onResize() {
  // Your code to handle screen width change goes here
 if(window.innerWidth < 900){
  var e = document.getElementById('windowsize');
  var value = e.getAttribute('smallpage');
  e.className = '';
  switch(+value){
    case 1:
      label = null;
      break;
    case 2:
      label = document.getElementById('teams').value;
      break;
    case 3:
      label = document.getElementById('years').value;
      break;
  }
  var table = document.getElementById("table");
  var thead = table.querySelector('thead');
  thead.querySelectorAll('th').forEach(th => {
    if(th.getAttribute('smallpage') == 0 || th.getAttribute('smallpage') == value ){
      if(th.getAttribute('label') == label){
        th.className = '';
      }
      
    } else {
      th.className = 'hidden';
    }
  });
  var tbody = table.querySelector('tbody');
  tbody.querySelectorAll('td').forEach(td => {
    if(td.getAttribute('smallpage') == 0 || td.getAttribute('smallpage') == value){
      if(td.getAttribute('label') == label){
        td.className = '';
      }
    } else {
      td.className = 'hidden';
    }
  }); 
 } else {
  var e = document.getElementById('windowsize');
  var value = e.getAttribute('smallpage');
  e.className = 'hidden';
   var table = document.getElementById("table");
  var thead = table.querySelector('thead');
  thead.querySelectorAll('th').forEach(th => {
    th.className = '';
  });
  var tbody = table.querySelector('tbody');
  tbody.querySelectorAll('td').forEach(td => {
    td.className = '';
  }); 
filterYear();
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
    } else if(th.innerHTML.indexOf('Rank') > -1){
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
  var value = e.getAttribute('smallpage');
  
  switch(+value){
    case 1:
      value = 3;
  e.setAttribute('smallpage',value);
      break;
    case 2:
      value = 3;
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
  var input = document.getElementById("searchInput");
  filter = input.value.toUpperCase();
  var table = document.getElementById("table");
  var tr = table.getElementsByTagName("tr");
  var page;
  var lastPage;
  var n = 0;
  // Loop through all table rows, and hide those who don't match the search query
  for (i = 0; i < tr.length; i++) {
    page = ~~((n) / 20) + 1;
    td = tr[i].getElementsByTagName("td")[1];
    if (td) {
      txtValue = td.textContent || td.innerText;
      if (txtValue.toUpperCase().indexOf(filter) > -1) {
        if (filter == "" && n >= 20) {
          tr[i].classList.add("hidden");
          tr[i].setAttribute("page", page);
          lastPage = page;
          n++;
        } else if (n < 20) {
          tr[i].classList.remove("hidden");
          tr[i].setAttribute("page", page);
          lastPage = page;
          n++;
        } else {
          tr[i].setAttribute("page", page);
          lastPage = page;
          n++;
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
function insertTeamDetails(stats){
  document.getElementById("logo").src = stats.logo ? stats.logo: "https://lh3.googleusercontent.com/d/17i8-h8BjwSx1Jjt9zHl9RxXokGI1pqHJ";
      document.getElementById("teamname").innerHTML = stats.name;
      document.getElementById("pos").innerHTML = stats.abbreviation;
  document.getElementById("owner").innerHTML = stats.currentOwner;
      document.getElementById("awards").innerHTML = stats.awards;
      
      document.getElementById("points").innerHTML = "<ul><li>Points For: "+stats.pointsfor+"</li><li>Points Against: "+stats.pointsagainst+"</li> <li>Record: "+stats.wins+"-"+stats.losses+"</li></ul>";
      
       document.getElementById("infos").innerHTML = "<ul><li>Stadium Name: "+stats.stadiumname+"</li><li>Location: "+stats.location+"</li> <li>Budget: $"+stats.budget+"</li></ul>"; 

}
function insertTable(data){
  var table = '<table id="table" class="playerTable"><thead>';
  table += '<tr class="hed1">';
  var yearFlag = true;
  var teamFlag = true;
  var firstYear;
  var firstTeam;
  var teams = new Array();
  var years = new Array();
  
  for(let cols of data.headers){
    if(!cols.name){
      table += `<th smallpage=0 colspan=${cols.colSpan}></th>`;
    } else if(!cols.year && !cols.team){
      table += `<th smallpage=1 colspan=${cols.colSpan}>${cols.name}</th>`;
    } else if(cols.team){
      if(teams.indexOf(cols.team) === -1) teams.push(cols.team);
      if(teamFlag){
        firstTeam = cols.team;
        teamFlag = false;
        table += `<th smallpage=2 label='${cols.team}' colSpan=${cols.colSpan}>${cols.name}</th>`;
      } else 
      table += `<th smallpage=2 label='${cols.team}' colSpan=${cols.colSpan} class='hidden'>${cols.name}</th>`;
    } else if(cols.year){
      if(years.indexOf(cols.year) === -1) years.push(cols.year);
      if(yearFlag){
        firstYear = cols.year;
        yearFlag = false;
        table += `<th smallpage=3 label='${cols.year}' colSpan=${cols.colSpan}>${cols.name}</th>`;
      } else
      table+= `<th smallpage=3 label='${cols.year}' colSpan=${cols.colSpan} class="hidden">${cols.name}</th>`;
    }
  }
  
  table += "</tr><tr class='hed2'>";
  const headersIndex = new Array();
  const smallPageIndex = new Array();
  
  for(let cols of data.headers){
    if(!cols.name){
      for(let header of cols.headers){
        table += `<th onClick="sortCol(this)" smallpage=0>${header}<span></span></th>`;
        headersIndex.push(null);
        smallPageIndex.push(0);
      }
    } else if(!cols.year && !cols.team){
      for(let header of cols.headers){
        table += `<th onClick="sortCol(this)" smallpage=1>${header}<span></span></th>`;
        headersIndex.push(null);
        smallPageIndex.push(1);
      }
    } else if(cols.team){
      if(cols.team == firstTeam){
        for(let header of cols.headers){
          table += `<th onClick="sortCol(this)" smallpage=2 label='${cols.team}'>${header}<span></span></th>`;
          headersIndex.push(cols.team);
          smallPageIndex.push(2);
        }
      } else {
        for(let header of cols.headers){
          table += `<th onClick="sortCol(this)" smallpage=2 label='${cols.team}' class='hidden'>${header}<span></span></th>`;
          headersIndex.push(cols.team);
          smallPageIndex.push(2);
        }
      }
    } else if(cols.year){
      if(cols.year == firstYear){
        for(let header of cols.headers){
          table += `<th onClick="sortCol(this)" smallpage=3 label='${cols.year}'>${header}<span></span></th>`; 
          headersIndex.push(cols.year);
          smallPageIndex.push(3);
        }
      } else {
        for(let header of cols.headers){
          table += `<th onClick="sortCol(this)" smallpage=3 label='${cols.year}' class='hidden'>${header}<span></span></th>`; 
          headersIndex.push(cols.year);
          smallPageIndex.push(3);
        }
      }
    }
  }
  
  table += "</tr></thead><tbody page=1>"
  
  var page;
  var n = 0;
  for(let [name, rowData] of Object.entries(data.data)){
    page = ~~(n / 20) + 1;
    if (n % 2 == 0 && n < 20)
      table += '<tr page=' + page + '>';
    else if (n % 2 == 1 && n < 20)
      table += '<tr class="alt" page=' + page + '>';
    else if (n % 2 == 0 && n >= 20)
      table += '<tr class="hidden" page=' + page + '>';
    else
      table += '<tr class="alt hidden" page=' + page + '>';
    n++;
    let i = 0;
    for(let cell of rowData){
      value = cell === null ? '--' : cell;
      value = value % 1 ? Math.round(value * 100)/100 : value;
      if(headersIndex[i])
        table += `<td smallpage=${smallPageIndex[i]} label='${headersIndex[i]}' class='`;
      else table +=`<td smallpage=${smallPageIndex[i]} class='`;
      switch(i){
        case 0:
          table += 'pos ';
          break;
        case 1:
          table += 'playername ';
          break;
        default:
          table += 'num ';
      } 
      if(headersIndex[i] && headersIndex[i] != firstTeam && headersIndex[i] != firstYear)
        table += 'hidden';
      table +=`'>${value}</td>`;
      i++;
    }
    table += '</tr>';
  }
  table += '</tbody></table>';
  
  var mySelect = document.getElementById('years');
  for(year of years){
    addOption(mySelect, year, year);
  }
  
  updatePageButtons(page);
  document.getElementById("json").innerHTML =  table;
  onResize();
}
async function go(){
  const teamName = "USA Brother Beaters";
  
  params = await getTeamData(teamName);
  stats = await getTeamDetails(params.teamId, params.teamGid);
  stats = await getTeamOwner(stats);
  
  stats = await getBudget(stats);

  table = await buildTable(params.teamId);
  
  insertTeamDetails(stats);
  insertTable(table);
}
window.addEventListener('resize', onResize);
go();