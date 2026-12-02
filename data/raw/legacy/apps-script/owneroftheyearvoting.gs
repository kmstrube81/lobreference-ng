//Global Vars
const approvedSubmitters = new Array("owner@example.com", "owner2@example.com"); //array of emails for sanity check to prevent spam
const indexID = "10cqIJpoWFq-5iu2k4rvHdmuyX7uCIZgMXiccoc5PYWc"; //ID for the player index sheet
const awardsID = "19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA"; //ID for awards sheet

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

  var year;
  var first;
  var second;
  var third;

  answers = e.response.getItemResponses(); //get responses
    for(i = 0; i < answers.length; i++){ //loop through responses and save them to vars
      //load responses into vars
      switch(answers[i].getItem().getTitle()){
        case "Year":
          year = answers[i].getResponse();
          break;
        case "1st Place":
          first = answers[i].getResponse();
          break;
        case "2nd Place":
          second = answers[i].getResponse();
          break;
        case "3rd Place":
          third = answers[i].getResponse();
          break;
        default: break;
      }
    }


  }
  catch (err) {
    throw err;  
  }

  //save votes
  processVotes(first, second, third, year);


}

function processVotes(first, second, third, year){
  //open awards spreadsheet
  var awardsSS = getSheetByGid(SpreadsheetApp.openById(awardsID),0);
  var row = awardsSS.getLastRow();

  //load sheet
  var playersID = indexID;
  var playersSS = SpreadsheetApp.openById(playersID);
  var playersSheet = getSheetByGid(playersSS,0);

  //load players
  var players = playersSheet.getDataRange().offset(1, 0, playersSheet.getLastRow() - 1).getValues();

  if(first){
    awardsSS.getRange(row+1,1,1,6).setValues([[row,"Owner of the Year", year, first, 5, "" ]]);
    row++;
  }
  if(second){
    awardsSS.getRange(row+1,1,1,6).setValues([[row,"Owner of the Year", year, second, 3, "" ]]);
    row++;
  }
  if(third){
    awardsSS.getRange(row+1,1,1,6).setValues([[row,"Owner of the Year", year, third, 1, "" ]]);
  }
  //load all votes
  awardsSS = getSheetByGid(SpreadsheetApp.openById(awardsID),0);
  row = awardsSS.getLastRow();

  var nominees = {}; // Object to store player names and scores
  var topScore = 0;
  var winner;

  var awards = awardsSS.getDataRange().offset(1, 0, row - 1).getValues();

  for(var i = 0; i < awards.length; i++){

    if(awards[i][1] != "Owner of the Year" || awards[i][2] != year) continue;

    playerName = awards[i][3];
    score = awards[i][4];

    if (!nominees[playerName]) {
      nominees[playerName] = 0; // Initialize score for new player
    }

    nominees[playerName] += score; // Add current score to player's total

    // Update top player if current score is higher
    if (nominees[playerName] > topScore) {
      topPlayer = playerName;
      topScore = nominees[playerName];
    }
  }
  
  //remove votes from nominee list
  for(var [name , player] of Object.entries(nominees)){

    for(i = 0; i < players.length; i++){
      if(name == players[i][0]){
        id = players[i][2];
        gid = 0;

        playerSS = SpreadsheetApp.openById(id);
        playerSheet = getSheetByGid(playerSS,gid);

        playerStats = playersSheet.getDataRange().getValues();

        playerStats[3][1] = removeSubstring("Owner of the Year " + year, playerStats[3][1], "|");

        playersSheet.getDataRange().setValues(playerStats);
        break;
      }
    }

  }

  //add award
  for(i = 0; i < players.length; i++){
      if(topPlayer == players[i][0]){
        id = players[i][2];
        gid = 0;

        topPlayerSS = SpreadsheetApp.openById(id);
        topPlayerSheet = getSheetByGid(topPlayerSS,gid);

        topPlayerStats = topPlayerSheet.getDataRange().getValues();

         //add championship to awards string
          topPlayerStats[3][1] = updatePipeDelimitedString(`Owner of the Year ${year}`, topPlayerStats[3][1]);

        topPlayerSheet.getDataRange().setValues(topPlayerStats);
        break;
      }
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