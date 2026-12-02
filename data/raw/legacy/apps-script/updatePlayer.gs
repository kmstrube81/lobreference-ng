const approvedSubmitters = new Array("owner@example.com", "owner2@example.com"); //array of emails for sanity check to prevent spam
const indexID = "1Ymgh8zdDIAStSANGvh2FEH2wQAcMZmVK704BFZUSOp4"; //ID for the player index sheet
const indexGID = "2139404852"; //GID for the score page of player index sheet
const seasonIndexID = "1P03TUjTr-MtrqYH476Y_GLgtN6PQc04XyV-7B9fNV_4"; //ID for the season index sheet
const boxscoreID = "1i8cIG7hqDObRI22nu-6brba-uN7gntTtcwqS3_zu6io";
const playoffBoxscoreID = "1Kg8lIOO26g6onbiObGNFudKLWzmNYUtiEYQ72rw1yts"; //ID for the boxscore entry sheet
const teamsIndexID = "1dk-kCMt75Mv8WAR0pBZRhcoXkxSPLNpwgM6Q3n34edY"; //ID for the team index sheet
const transactionsID = "19heyNbqTXKXR7pYh8mB0PShnIcjp9AFRRXOR2ppRmaY";
const awardsID = "19fWiArFs7jgH3d6XadUBgEJ3GZTNogVnDwu1Sy-DMNA";
const imageFolder = "1guItH2f1Ozc68K8ZAXKUlIwU2eFQ1AT1"; //ID for player images folder
const boxscoreFormID = "1VK-p-ZnSJjE0WpQKfti54nvmJlAR5mIkhTGU507fcvY";
const playoffBoxscoreFormID = "1O_W-N2Th-tpoVIH9LSmTpaXyrTKT3kZlTx15PHh5l5w";
const updateFormID = "1VzQHZhJRtW7CqMpU6lZae9P6payx_3X3aj_7ol1PG6E";
const updateBoxScoreFormID = "1sF_jTWwQqYJI4O-TR3LzcEZhIFeg3o6AuteTml6PE-M";
const mvpVotingForm = "1kJ58N1BkUoRfvn6B0aYzkvS-7IN4jr-x00B_vVwGmjQ";
const keeperForm = "1Bvzx4QluybKRHAD2fNIftB_NhrMxWSP8ZGPvnGPew-4";
const hofVotingForm = "1BYjkgKV4KicwxLbagrjm0-zjNmsNMD_l3VNc2rhBLwg";
const auctionForm = "1tIrHDFZirz9NyQk_bTJRC0u275GrOcoOLjN9KepvhaY";
const rookieForm = "1RuLza3l4-DOnZtZ5RxJJZ_OIHcYaBKRi2NOzvMcsgI4";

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
  }
  catch (err) {
    throw err;  
  }

  var OGname;
  var name;
  var pos;
  var headshot;
  var nameFlag = false;

  answers = e.response.getItemResponses(); //get responses
    for(i = 0; i < answers.length; i++){ //loop through responses and save them to vars
      //load responses into vars
      switch(answers[i].getItem().getTitle()){
        case "Player":
          OGname = answers[i].getResponse();
          break;
        case "Name":
          name = answers[i].getResponse();
          break;
        case "Position":
          pos = answers[i].getResponse();
          break;
        case "Player Headshot":
          headshot = answers[i].getResponse();
          break;
        default: break;
      }
    }

  //update name
  if(name){
    //player Index
    replaceAllInSheet(OGname, name, indexID);
    //player all score
    replaceAllInSheet(OGname, name, indexID, indexGID);
    //load player sheet
    var sheet = getSheetByGid(SpreadsheetApp.openById(indexID),0);
    var data = sheet.getDataRange().getValues(); // Get all sheet data
    replaceAllInSheet(OGname,name,getPlayerID(name,data,0));
    replaceAllInSheet(OGname,name,getPlayerID(name,data,0),getPlayerGID(name,data,0));
    //team sheet
    sheet = getSheetByGid(SpreadsheetApp.openById(teamsIndexID),0);
    data = sheet.getDataRange().getValues(); // Get all sheet data
    for(var i = 1; i < data.length; i++){
      replaceAllInSheet(OGname,name,data[i][4]);
    }
    //season sheet
    sheet = getSheetByGid(SpreadsheetApp.openById(seasonIndexID),0);
    data = sheet.getDataRange().getValues(); // Get all sheet data
    for(var i = 1; i < data.length; i++){
      replaceAllInSheet(OGname,name,data[i][1]);
    }
    //box scores
    replaceAllInSheet(OGname, name, boxscoreID);
    replaceAllInSheet(OGname, name, playoffBoxscoreID);
    
    //awards
    replaceAllInSheet(OGname, name, transactionsID);
    //transactions
    replaceAllInSheet(OGname, name, awardsID);
    nameFlag = true;
  }
  if(!nameFlag)
    name = OGname;
  if(pos){
    //update position player index
    sheet = getSheetByGid(SpreadsheetApp.openById(indexID),0);
    data = sheet.getDataRange().getValues(); // Get all sheet data
    var row = checkScoreSheetForPlayer(name, data, 0);
    if(row > -1)
      sheet.getRange(row,2,1,1).setValue(pos);
    sheet = getSheetByGid(SpreadsheetApp.openById(indexID),indexGID);
    data = sheet.getDataRange().getValues(); // Get all sheet data
    row = checkScoreSheetForPlayer(name, data, 1);
    if(row > -1)
      sheet.getRange(row,1,1,1).setValue(pos);
    //update player sheet
    sheet = getSheetByGid(SpreadsheetApp.openById(indexID),0);
    data = sheet.getDataRange().getValues(); // Get all sheet data
    var pid = getPlayerID(name, data, 0);
    var pgid = getPlayerGID(name, data, 0);
    sheet = getSheetByGid(SpreadsheetApp.openById(pid),pgid);
    data = sheet.getRange(2,2,1,1).setValue(pos);
    //update team
    sheet = getSheetByGid(SpreadsheetApp.openById(teamsIndexID),0);
    data = sheet.getDataRange().getValues(); // Get all sheet data
    for(var i = 1; i < data.length; i++){
      row = checkScoreSheetForPlayer(name, data, 1);
      if(row > -1)
        sheet.getRange(row,2,1,1).setValue(pos);
    }
    //up  date season
    sheet = getSheetByGid(SpreadsheetApp.openById(seasonIndexID),0);
    data = sheet.getDataRange().getValues(); // Get all sheet data
    for(var i = 1; i < data.length; i++){
      row = checkScoreSheetForPlayer(name, data, 1);
      if(row > -1)
        sheet.getRange(row,2,1,1).setValue(pos);
    }
  }
  //update headshot
  if(headshot){
     var imgfolder = DriveApp.getFolderById(imageFolder);
    // Check if folder exists
    if (!imgfolder) {
      throw new Error('Folder not found');
    }
    //process headshot
    var img = DriveApp.getFileById(headshot);
    img.setSharing(DriveApp.Access.ANYONE, DriveApp.Permission.VIEW);
    img.moveTo(imgfolder);
    headshot = "https://lh3.googleusercontent.com/d/" + headshot;

    sheet.getSheetByGid(SpreadsheetApp.openById(pid),pgid);
    data = sheet.getRange(3,2,1,1).setValue(headshot);
    sheet.getRange(3,2,1,1).setNumberFormat('@STRING@');
  }

  //update box score form
  updateBoxScoreForm();
  updatePlayoffBoxScoreForm();
  updatePlayerForm();
  updateBoxscoreUpdateForm();
  updateMVPVotingForm();
  updateHOFVotingForm();
  updateKeeperForm();
  updateAuctionForm();
  updateRookieForm();
}
function updateBoxScoreForm(){
  // Get the sheet object (you can replace 'sheet' with the actual sheet object)
  var indexSS = SpreadsheetApp.openById(indexID);
  var indexSheet = getSheetByGid(indexSS, 0);

  // Use find to search for the value in the entire sheet (excluding headers)
  var searchRange = indexSheet.getDataRange().getValues();
  var QBs = new Array();
  var RBs = new Array();
  var WRs = new Array();
  var TEs = new Array();
  var FLEXes = new Array();
  var DSTs = new Array();
  var Ks = new Array();
  //load arrays
  for(var i = 1; i < searchRange.length; i++){
    if(searchRange[i][1] === "QB") QBs.push(searchRange[i][0]);
    if(searchRange[i][1] === "RB") { RBs.push(searchRange[i][0]); FLEXes.push(searchRange[i][0]); }
    if(searchRange[i][1] === "WR") { WRs.push(searchRange[i][0]); FLEXes.push(searchRange[i][0]); }
    if(searchRange[i][1] === "TE") { TEs.push(searchRange[i][0]); FLEXes.push(searchRange[i][0]); }
    if(searchRange[i][1] === "DST") DSTs.push(searchRange[i][0]);
    if(searchRange[i][1] === "K") Ks.push(searchRange[i][0]);
  }
  //load arrays with placeholder if empty
  if(QBs.length < 1) QBs.push("No Players");
  if(RBs.length < 1) RBs.push("No Players");
  if(WRs.length < 1) WRs.push("No Players");
  if(TEs.length < 1) TEs.push("No Players");
  if(FLEXes.length < 1) FLEXes.push("No Players");
  if(DSTs.length < 1) DSTs.push("No Players");
  if(Ks.length < 1) Ks.push("No Players");

  //open Form
  var form = FormApp.openById(boxscoreFormID);
  var questions = form.getItems();
  var item;
  var values;
  
  for(var i = 0; i < questions.length; i++) {
    /*
    4 = > QB
    6 = > RB
    8 = > WR1
    10 = > WR2
    12 = > TE
    14 = > FLEX1
    16 = > FLEX2
    18 = > DST
    20 = > K
    24 = > QB
    26 = > RB
    28 = > WR1
    30 = > WR2
    32 = > TE
    34 = > FLEX1
    36 = > FLEX2
    38 = > DST
    40 = > K
     */
    
    switch(i){
      case 4:
        values = QBs.sort();
        break;
      case 6:
        values = RBs.sort();
        break;
      case 8:
      case 10:
        values = WRs.sort();
        break;
      case 12:
        values = TEs.sort();
        break;
      case 14:
      case 16:
        values = FLEXes.sort();
        break;
      case 18:
        values = DSTs.sort();
        break;
      case 20:
        values = Ks.sort();
        break;
      case 24:
        values = QBs.sort();
        break;
      case 26:
        values = RBs.sort();
        break;
      case 28:
      case 30:
        values = WRs.sort();
        break;
      case 32:
        values = TEs.sort();
        break;
      case 34:
      case 36:
        values = FLEXes.sort();
        break;
      case 38:
        values = DSTs.sort();
        break;
      case 40:
        values = Ks.sort();
        break;
      default:
        continue;
    }
    item = questions[i];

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

}
function updatePlayoffBoxScoreForm(){
  // Get the sheet object (you can replace 'sheet' with the actual sheet object)
  var indexSS = SpreadsheetApp.openById(indexID);
  var indexSheet = getSheetByGid(indexSS, 0);

  // Use find to search for the value in the entire sheet (excluding headers)
  var searchRange = indexSheet.getDataRange().getValues();
  var QBs = new Array();
  var RBs = new Array();
  var WRs = new Array();
  var TEs = new Array();
  var FLEXes = new Array();
  var DSTs = new Array();
  var Ks = new Array();
  //load arrays
  for(var i = 1; i < searchRange.length; i++){
    if(searchRange[i][1] === "QB") QBs.push(searchRange[i][0]);
    if(searchRange[i][1] === "RB") { RBs.push(searchRange[i][0]); FLEXes.push(searchRange[i][0]); }
    if(searchRange[i][1] === "WR") { WRs.push(searchRange[i][0]); FLEXes.push(searchRange[i][0]); }
    if(searchRange[i][1] === "TE") { TEs.push(searchRange[i][0]); FLEXes.push(searchRange[i][0]); }
    if(searchRange[i][1] === "DST") DSTs.push(searchRange[i][0]);
    if(searchRange[i][1] === "K") Ks.push(searchRange[i][0]);
  }
  //load arrays with placeholder if empty
  if(QBs.length < 1) QBs.push("No Players");
  if(RBs.length < 1) RBs.push("No Players");
  if(WRs.length < 1) WRs.push("No Players");
  if(TEs.length < 1) TEs.push("No Players");
  if(FLEXes.length < 1) FLEXes.push("No Players");
  if(DSTs.length < 1) DSTs.push("No Players");
  if(Ks.length < 1) Ks.push("No Players");

  //open Form
  var form = FormApp.openById(playoffBoxscoreFormID);
  var questions = form.getItems();
  var item;
  var values;
  
  for(var i = 0; i < questions.length; i++) {
    /*
    5 = > QB
    7 = > RB
    9 = > WR1
    11 = > WR2
    13 = > TE
    15 = > FLEX1
    17 = > FLEX2
    19 = > DST
    21 = > K
    26 = > QB
    28 = > RB
    30 = > WR1
    32 = > WR2
    34 = > TE
    36 = > FLEX1
    38 = > FLEX2
    40 = > DST
    42 = > K
     */
    
    switch(i){
      case 5:
        values = QBs.sort();
        break;
      case 7:
        values = RBs.sort();
        break;
      case 9:
      case 11:
        values = WRs.sort();
        break;
      case 13:
        values = TEs.sort();
        break;
      case 15:
      case 17:
        values = FLEXes.sort();
        break;
      case 19:
        values = DSTs.sort();
        break;
      case 21:
        values = Ks.sort();
        break;
      case 26:
        values = QBs.sort();
        break;
      case 28:
        values = RBs.sort();
        break;
      case 30:
      case 32:
        values = WRs.sort();
        break;
      case 34:
        values = TEs.sort();
        break;
      case 36:
      case 38:
        values = FLEXes.sort();
        break;
      case 40:
        values = DSTs.sort();
        break;
      case 42:
        values = Ks.sort();
        break;
      default:
        continue;
    }
    item = questions[i];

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

}
function updateBoxscoreUpdateForm(){
  // Get the sheet object (you can replace 'sheet' with the actual sheet object)
  var indexSS = SpreadsheetApp.openById(indexID);
  var indexSheet = getSheetByGid(indexSS, 0);

  // Use find to search for the value in the entire sheet (excluding headers)
  var searchRange = indexSheet.getDataRange().getValues();
  var players = new Array();
  //load arrays
  for(var i = 1; i < searchRange.length; i++){
   players.push(searchRange[i][0]);
  }
  //load arrays with placeholder if empty
  if(players.length < 1) players.push("No Players");

  //open Form
  var form = FormApp.openById(updateBoxScoreFormID);
  var questions = form.getItems();
  var item;
  var values = players.sort();

  item = questions[5];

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
function updateMVPVotingForm(){
  // Get the sheet object (you can replace 'sheet' with the actual sheet object)
  var indexSS = SpreadsheetApp.openById(indexID);
  var indexSheet = getSheetByGid(indexSS, 0);

  // Use find to search for the value in the entire sheet (excluding headers)
  var searchRange = indexSheet.getDataRange().getValues();
  var players = new Array();
  //load arrays
  for(var i = 1; i < searchRange.length; i++){
   players.push(searchRange[i][0]);
  }
  //load arrays with placeholder if empty
  if(players.length < 1) players.push("No Players");

  //open Form
  var form = FormApp.openById(mvpVotingForm);
  var questions = form.getItems();
  var item;
  var values = players.sort();

  item = questions[1];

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
  
item = questions[2];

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

    item = questions[3];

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
function updateHOFVotingForm(){
  // Get the sheet object (you can replace 'sheet' with the actual sheet object)
  var indexSS = SpreadsheetApp.openById(indexID);
  var indexSheet = getSheetByGid(indexSS, 0);

  // Use find to search for the value in the entire sheet (excluding headers)
  var searchRange = indexSheet.getDataRange().getValues();
  var players = new Array();
  //load arrays
  for(var i = 1; i < searchRange.length; i++){
   players.push(searchRange[i][0]);
  }
  //load arrays with placeholder if empty
  if(players.length < 1) players.push("No Players");

  //open Form
  var form = FormApp.openById(hofVotingForm);
  var questions = form.getItems();
  var item;
  var values = players.sort();

  item = questions[1];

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
function updateKeeperForm(){
  // Get the sheet object (you can replace 'sheet' with the actual sheet object)
  var indexSS = SpreadsheetApp.openById(indexID);
  var indexSheet = getSheetByGid(indexSS, 0);

  // Use find to search for the value in the entire sheet (excluding headers)
  var searchRange = indexSheet.getDataRange().getValues();
  var players = new Array();
  //load arrays
  for(var i = 1; i < searchRange.length; i++){
   players.push(searchRange[i][0]);
  }
  //load arrays with placeholder if empty
  if(players.length < 1) players.push("No Players");

  //open Form
  var form = FormApp.openById(keeperForm);
  var questions = form.getItems();
  var item;
  var values = players.sort();

  item = questions[2];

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
function updateAuctionForm(){
  // Get the sheet object (you can replace 'sheet' with the actual sheet object)
  var indexSS = SpreadsheetApp.openById(indexID);
  var indexSheet = getSheetByGid(indexSS, 0);

  // Use find to search for the value in the entire sheet (excluding headers)
  var searchRange = indexSheet.getDataRange().getValues();
  var players = new Array();
  //load arrays
  for(var i = 1; i < searchRange.length; i++){
   players.push(searchRange[i][0]);
  }
  //load arrays with placeholder if empty
  if(players.length < 1) players.push("No Players");

  //open Form
  var form = FormApp.openById(auctionForm);
  var questions = form.getItems();
  var item;
  var values = players.sort();

  item = questions[2];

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
function updateRookieForm(){
  // Get the sheet object (you can replace 'sheet' with the actual sheet object)
  var indexSS = SpreadsheetApp.openById(indexID);
  var indexSheet = getSheetByGid(indexSS, 0);

  // Use find to search for the value in the entire sheet (excluding headers)
  var searchRange = indexSheet.getDataRange().getValues();
  var players = new Array();
  //load arrays
  for(var i = 1; i < searchRange.length; i++){
   players.push(searchRange[i][0]);
  }
  //load arrays with placeholder if empty
  if(players.length < 1) players.push("No Players");

  //open Form
  var form = FormApp.openById(rookieForm);
  var questions = form.getItems();
  var item;
  var values = players.sort();

  item = questions[2];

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
function updatePlayerForm(){
  // Get the sheet object (you can replace 'sheet' with the actual sheet object)
  var indexSS = SpreadsheetApp.openById(indexID);
  var indexSheet = getSheetByGid(indexSS, 0);

  // Use find to search for the value in the entire sheet (excluding headers)
  var searchRange = indexSheet.getDataRange().getValues();
  var players = new Array();
  //load arrays
  for(var i = 1; i < searchRange.length; i++){
   players.push(searchRange[i][0]);
  }
  //load arrays with placeholder if empty
  if(players.length < 1) players.push("No Players");

  //open Form
  var form = FormApp.openById(updateFormID);
  var questions = form.getItems();
  var item;
  var values = players.sort();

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
function replaceAllInSheet(searchString, replaceString, sheetName, sheetGID = 0) {

  var sheet = getSheetByGid(SpreadsheetApp.openById(sheetName),sheetGID);
  var data = sheet.getDataRange().getValues(); // Get all sheet data

  // Replace occurrences in the data array
  for (let i = 0; i < data.length; i++) {
    for (let j = 0; j < data[i].length; j++) {
      data[i][j] = data[i][j].toString().replace(new RegExp(searchString, "g"), replaceString);
    }
  }

  // Update the sheet with the modified data
  sheet.getDataRange().setValues(data);
  sheet.getDataRange().setNumberFormat('@STRING@');
}
function checkScoreSheetForPlayer(name, index, nameIndex = 1){

  for(var i = 1; i < index.length; i++){
    if(index[i][nameIndex] === name) return i+1;
  }
  return -1; // Indicate value not found
}
function getGidFromTeamsSheet(name, index){

  for(var i = 0; i < index.length; i++){
    if(index[i][0] === name) return index[i][6];
  }
  return -1; // Indicate value not found
}
function getPlayerID(name, playersSheet, nameIndex = 1){

  row = checkScoreSheetForPlayer(name, playersSheet, nameIndex);

  return playersSheet[row][2];

}
function getPlayerGID(name, playersSheet, nameIndex = 0){

  row = checkScoreSheetForPlayer(name, playersSheet, nameIndex);

  return playersSheet[row][4];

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
function sortByColumnIndex(array, sortIndex) {
  // Sort the array using the custom comparison function
  return array.sort((row1, row2) => {
    return row2[sortIndex] - row1[sortIndex];
  });
}