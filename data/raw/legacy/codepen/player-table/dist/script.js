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

function addOption(selectElement, text, value) {
  var option = document.createElement('option');
  option.text = text;
  option.value = value;
  selectElement.append(option);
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
      label = document.getElementById('teams').value;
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
filterYear();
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
function filterTeam(){
  let selectElement = document.getElementById('teams');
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

async function insertTable(){
    
  let data;
  
  try{
    data = await googleJsonToObj("SELECT *", scoreId, scoreGid,false, 1, "B" );
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  
  
  let table = document.createElement("table");
  table.id = "table";
  table.className = "playerTable";
  let thead = document.createElement("thead");
  let tr = document.createElement("tr");
  tr.className = "hed1"
  
  let th = document.createElement("th");
  th.colSpan = 2;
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
  
  let keys = {};
  
  for(let row of Object.values(data)){
    let okeys = Object.keys(row);
    for(let key of okeys)
      keys[key] = "key";
  }
  
  keys = Object.keys(keys);
  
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
    th.setAttribute('onclick', 'sortCol(this)');
    let split = key.split(' ');
    
    if(split.length < 2){
      
      switch(i){
        case 0:
          th.classList.add("pos");
          th.setAttribute("smallpage",0);
          break;
        case 1:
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
  
  
  for(let [name, row] of Object.entries(data)){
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
      
      value = cell === null ? '--' : cell;
      value = value % 1 ? Math.round(value * 100)/100 : value;
      let split = key.split(' ');
      
      switch(i){
        case 0:
          td.classList.add("pos");
          td.textContent = value;
          td.setAttribute("smallpage",0);
          break;
        case 1:
          td.classList.add("playerName");
          td.innerHTML = `<img class="logo" src=${players[name]["Headshot"]} /><span>${value}</span>`;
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
  
  updatePageButtons(page);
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
function updateHeadline() {
  const e = document.getElementById("headline");
  e.innerHTML = `${headline} Stats`;
}
async function go(){
  
  updateHeadline();
  
  while( !teams || !seasons || !players){
  await new Promise(resolve => setTimeout(resolve, 100));
  }
  
   var mySelect = document.getElementById('years');
  for(let year of Object.keys(seasons)){
    addOption(mySelect, year, year);
  }
  
  mySelect = document.getElementById('teams');
  
  for(let team of Object.values(teams)){
    addOption(mySelect, team["Name"], team["Short Code"]);
  }
  
  loading("Building Player Table...","loading");
  
  try {
   await insertTable();
  } catch (error) {
    loading(`Error loading object: ${error}`, "loading", false, true);
  }
  loading("Done!","loading",false);
}
window.addEventListener('resize', onResize);
go();