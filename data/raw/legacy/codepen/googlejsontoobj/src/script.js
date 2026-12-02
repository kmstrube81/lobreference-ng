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
function go(){
  
  let id = document.getElementById("id").value;
  let gid = document.getElementById("gid").value;
  let query = document.getElementById("query").value;
  let label = document.getElementById("label").value;
  let headers = document.getElementById("headers").checked ? 1 : 0;
  let kvp = document.getElementById("kvp").checked ? 1 : 0;
  googleJsonToObj(query, id, gid, kvp, headers, label)
  .then((data) => {
    document.getElementById("json").textContent = JSON.stringify(data,undefined,2);
  })
  .catch((error) => {
    console.log(`id:${id}`);
    console.log(`gid:${gid}`);
    console.log(`query:${query}`);
    console.log(`label:${label}`);
    console.log(`headers:${headers}`);
    document.getElementById("json").textContent = `Error loading object: ${error}`;
  });
}