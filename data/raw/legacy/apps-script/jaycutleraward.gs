//Global Vars
const approvedSubmitters = new Array("owner@example.com", "owner2@example.com"); //array of emails for sanity check to prevent spam
const indexID = "1Ymgh8zdDIAStSANGvh2FEH2wQAcMZmVK704BFZUSOp4"; //ID for the player index sheet
const indexGID = "2139404852"; //GID for the score page of player index sheet
const awardsID = "19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA"; //ID for awards sheet
const seasonsIndexId = "1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4";
const blurbForm = "1A1z5cvVPbRynVtj4gkGswtTw7jU-fcJtKnpqXnfmlRY";

function removeSubstring(substringToRemove, text, delimiter = "|") {
     // Split the string into an array
  const elements = text.split(delimiter);

  // Filter out the substring to remove
  const filteredElements = elements.filter(element => element.toUpperCase().trim() !== substringToRemove.toUpperCase().trim());

  // Rebuild the string with remaining elements
  let newText = filteredElements.join(delimiter);

  // Remove trailing/leading delimiters if only one element remains
  if (filteredElements.length === 1) {
    newText = newText.trim(); // Remove leading/trailing spaces/delimiters
  }

  return newText;
}

function onFormSubmit(e) {
  // for tests
  if (!e) { 
    // test object
    var form = FormApp.getActiveForm()
    var responses = form.getResponses();
    e = {"authMode":"FULL",
         "response": responses[responses.length - 1], // last response
         "source": form,
         "triggerUid":"5125265"};
  };
  // do your job here
  try {
    //email sanity check
    var mail = e.response.getRespondentEmail();
    var errFlag = true;
    for(var n = 0; n < approvedSubmitters.length; n++)
    {
      if(approvedSubmitters[n] == mail)
        errFlag = false;
    }
  if(errFlag) throw new Error( "Non approved submitter." );

  var string;
  var blurb;
  var year;

  answers = e.response.getItemResponses(); //get responses
    for(i = 0; i < answers.length; i++){ //loop through responses and save them to vars
      //load responses into vars
      switch(answers[i].getItem().getTitle()){
        case 'Award "Winner"':
          name = answers[i].getResponse();
          break;
        case "Year":
          year = answers[i].getResponse();
        case "Blurb":
          blurb = answers[i].getResponse();
          break;
        default: break;
      }
    }


  }
  catch (err) {
    throw err;  
  }

  //save votes
  processVotes(name, year, blurb);


}

function processVotes(name, year, blurb){
  //open awards spreadsheet
  var awardsSS = getSheetByGid(SpreadsheetApp.openById(awardsID),0);
  var row = awardsSS.getLastRow();

  //load sheet
  var playersID = indexID;
  var playersSS = SpreadsheetApp.openById(playersID);
  var playersSheet = getSheetByGid(playersSS,0);

  //load players
  var players = playersSheet.getDataRange().offset(1, 0, playersSheet.getLastRow() - 1).getValues();

  let award = "Jay Cutler Award";

  
  awardsSS.getRange(row+1,1,1,6).setValues([[row, award, year, name, 1, blurb ]]);
  
  
  //load sheet
  var playersID = indexID;
  var playersSS = SpreadsheetApp.openById(playersID);
  var playersSheet = getSheetByGid(playersSS,0);

  //load players
  var players = playersSheet.getDataRange().offset(1, 0, playersSheet.getLastRow() - 1).getValues();

  for(i = 0; i < players.length; i++){
    if(name == players[i][0]){
      id = players[i][2];
      gid = players[i][4];

      playerSS = SpreadsheetApp.openById(id);
      playerSheet = getSheetByGid(playerSS,gid);

      playerStats = playersSheet.getDataRange().getValues();

      playerStats[9][1] = removeSubstring("Jay Cutler Award " + year, playerStats[9][1],"|");

      playersSheet.getDataRange().setValues(playerStats);
      break;
    }
  }
}

function compileWinners(){

  let seasons = arrayAsObj(getSheetByGid(SpreadsheetApp.openById(seasonsIndexId),0).getDataRange().getValues());
  let awardsVotes = arrayAsObj(getSheetByGid(SpreadsheetApp.openById(awardsID),0).getDataRange().getValues());

  let awards = new Array();

  for(let year of Object.keys(seasons)){
    let awardsYear = {};
    console.log(`proccesing ${year} awards`);
    for(let vote of Object.values(awardsVotes)){
      if( vote["award year"] != year ) continue;
      let awardName = vote["award name"];
      let name = vote["name"];
      let score = vote["vote value"] == -1 ? 999 : parseInt(vote["vote value"]);
      if(!awardsYear[awardName]){
        awardsYear[awardName] = {};
      }
      
      if(!awardsYear[awardName][name]){
        awardsYear[awardName][name] = {"name" : name,
                                      "score" : score};
      } else {
        awardsYear[awardName][name]["score"] += score;
      }
    }
    //get top score and then add it to either ["players"] or ["owners"] awards
    for(let [ awardname, row] of Object.entries(awardsYear)){
      let nominees = Object.values(row);
      let winners = nominees.reduce((topScorers, currentPlayer) => {
        if(awardname == "Hall of Fame"){
            let threshold;
            if( year < 2020 )
              threshold = 4;
            else
              threshold = 6;
          if(currentPlayer.score >= threshold)
            topScorers.push(currentPlayer);
          return topScorers;
        } else {
          if (currentPlayer.score > topScorers[0].score) {
            return [currentPlayer]; // New top scorer
          } else if (currentPlayer.score === topScorers[0].score) {
            topScorers.push(currentPlayer); // Tie, add to top scorers
          }
          return topScorers;
        }
      },[nominees[0]]);

      for(let winner of winners){
        awards[`${awardname}|${year}|${winner["name"]}`] = winner["name"];
      }
    }
  }
  //open Form
  var form = FormApp.openById(blurbForm);
  var questions = form.getItems();
  var item;
  var values = Object.keys(awards);

  item = questions[0];

  switch (item.getType()) {
    case FormApp.ItemType.CHECKBOX:
      item.asCheckboxItem().setChoiceValues(values);
      break;
    case FormApp.ItemType.LIST:
      item.asListItem().setChoiceValues(values);
      break;
    case FormApp.ItemType.MULTIPLE_CHOICE:
      item.asMultipleChoiceItem().setChoiceValues(values);
      break;
    default:
    // ignore item
  }
}

function getSheetByGid(spreadsheet, gid){
    gid = +gid || 0;
    var res_ = undefined;
    var sheets_ = spreadsheet.getSheets();
    for(var i = sheets_.length; i--; ){
        if(sheets_[i].getSheetId() === gid){
            res_ = sheets_[i];
            break;
        }
    }

    return res_;
}
function updatePipeDelimitedString(stringToInsert, string = ""){

    if(string == ""){  
    string = stringToInsert;
    return string;
  }

  const delimiter = "|";

  const elements = stringToInsert.split(delimiter);

  for(element of elements){
    string = mergeString(element.trim(),string,delimiter);
  }
  return string;
}

function mergeString(stringToInsert, string, delimiter){

  if(string == ""){  
    string = stringToInsert;
    return string;
  }

  // Split the string into an array
  const elements = string.split(delimiter);

  // Filter original string for string to insert in case its already present
  const filteredElements = elements.filter(element => element.trim().toUpperCase() == stringToInsert.toUpperCase());

  // Remove trailing/leading delimiters if only one element remains
  if (filteredElements.length) {
    return string; // Remove leading/trailing spaces/delimiters
  }

  //insert new string to end of current string
  return string + " | " + stringToInsert;

}
function arrayAsObj(array, key = 0){
  let obj = {};
  let headers = false;

  for(let row of array){
    if(!headers){
      headers = row;
      continue;
    }
    obj[row[key]] = {};

    let i = 0;
    while(i < headers.length){
      obj[row[key]][headers[i]] = row[i];
      i++;
    }
  }
  return obj;
}
function arrayAsObjStats(array){

  let obj = {};

  for(let row of array){
    obj[row[0]] = row[1];
  }
  return obj;
}