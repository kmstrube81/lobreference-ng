const DEBUG = true;
//load players
let players;
let playersIndexID = LeagueofBrothersFunctions.getGlobalVar("playersIndexID");
let playersScoringGID = LeagueofBrothersFunctions.getGlobalVar("playersScoringGID");
try {
  if(DEBUG) console.log("Loading Players....");
  players = LeagueofBrothersFunctions.googleSheetsToObj(playersIndexID);
} catch (error) {
  if(DEBUG ) console.log(error.message);
}
/*
let seasons;
try {
  if(DEBUG) console.log("Loading Seasons....");
  seasons = LeagueofBrothersFunctions.googleSheetsToObj(LeagueofBrothersFunctions.getGlobalVar("seasonsIndexID"));
} catch (error) {
  if(DEBUG ) console.log(error.message);
}
//Load Teams
let teams;
try {
  if(DEBUG) console.log("Loading Teams....");
  teams = LeagueofBrothersFunctions.googleSheetsToObj(LeagueofBrothersFunctions.getGlobalVar("teamsIndexID"));
  for(let team of Object.values(teams)){
    teams[team["Short Code"]] = team;
  }
} catch (error) {
  if(DEBUG ) console.log(error.message);
}*/
/**
 * processes specified form response to add players and related functions
 *
 * @param {object} google forms response object
 * @return {boolean} returns true if successful or false otherwise
 */
function addPlayer(form) {
  let attempts = 0;
  //wait for vars to load
  while (!players){
    Utilities.sleep(1000);
    attempts++;
    if(attempts > 10)
      return false;
  }
  //attempt to parse form
  if(DEBUG) console.log("Attempting to parse form...");
  try {
    //email sanity check
    if(DEBUG) console.log("Attempting submitter sanity check...");
    let mail = form.response.getRespondentEmail(); //get submitter mail from form response
    let errFlag = true; //assume error unless mail matches
    if(DEBUG) console.log("Getting Approved Submitters...");
    let approvedSubmitters = LeagueofBrothersFunctions.getApprovedSubmitters("e.getId()"); //load approved submitters for form
    for(let email of approvedSubmitters){ //loop through all approved emails
      if(DEBUG) console.log(`email: ${email}, mail: ${mail}`);
      if(email == mail){
        if(DEBUG) console.log("email == mail");
        errFlag = false; //if one of mails match, set error flag to false
      }
    }
    if(errFlag) throw new Error( "Non approved submitter." ); //if no matches stop execution and submit error to log
  } catch (err) {
    if(DEBUG) console.log(err.message);
    throw err;  
  }

  let obj = LeagueofBrothersFunctions.getAnswers(form);

  let name = obj["Name"];
  let pos = obj["Position"];
  let headshot = obj["Player Headshot"];

  if(name in players){
    players[name]["Position"] = pos;
    players[name]["Headshot"] = headshot;
    updatePlayerStats(players[name]);
    if(DEBUG) console.log(`updating players index...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(players,false));
      console.log(`updated players index!`);
  } else {
    let player = {
      "Name": name,
      "Position": pos,
      "ID": 0,
      "Scoring GID": 0,
      "Stats GID": 0,
      "Headshot": headshot,
      "Status": 0,
      "Ranked": 0
    };
    if(DEBUG) console.log(`creating new player sheet...`);
    let ids = createPlayerSpreadsheet(player);
    player["ID"] = ids.id;
    player["Stats GID"] = ids.gid;
    players[name] = player;
    if(DEBUG) console.log(`updating players index...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(players,false));
      console.log(`updated players index!`);
  }
  if(DEBUG) console.log(`updating forms...`);
  if(DEBUG) console.log(`updating boxscore form...`);
  updateForm(
    LeagueofBrothersFunctions.getGlobalVar("createBoxscoreForm"),
    [4,6,8,10,12,14,16,18,20,24,26,28,30,32,34,36,38,40],
    ['QB','RB','WR','WRTE','TE','FLEX','FLEX','DST','K','QB','RB','WR','WRTE','TE','FLEX','FLEX','DST','K']
    );
  if(DEBUG) console.log(`updated boxscore form!`);
  if(DEBUG) console.log(`updating playoff boxscore form...`);
  updateForm(
    LeagueofBrothersFunctions.getGlobalVar("createPlayoffBoxscoreForm"),
    [5,7,9,11,13,15,17,19,21,26,28,30,32,34,36,38,40,42],
    ['QB','RB','WR','WRTE','TE','FLEX','FLEX','DST','K','QB','RB','WR','WRTE','TE','FLEX','FLEX','DST','K']
    );
  if(DEBUG) console.log(`updated playoff boxscore form!`);
  if(DEBUG) console.log(`updating Update Player form...`);
  updateForm(
    LeagueofBrothersFunctions.getGlobalVar("updatePlayerForm"),
    [0]
    );
  if(DEBUG) console.log(`updated Update Player form!`);
  if(DEBUG) console.log(`updating Keeper form...`);
  updateForm(
    LeagueofBrothersFunctions.getGlobalVar("keeperForm"),
    [2,4,6]
    );
  if(DEBUG) console.log(`updated Keeper form!`);
  if(DEBUG) console.log(`updating HOF Voting form...`);
  updateForm(
    LeagueofBrothersFunctions.getGlobalVar("hofVotingForm"),
    [1]
    );
  if(DEBUG) console.log(`updated HOF Voting form!`);
  if(DEBUG) console.log(`updating Auction Draft form...`);
  updateForm(
    LeagueofBrothersFunctions.getGlobalVar("auctionForm"),
    [2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32]
    );
  if(DEBUG) console.log(`updated Auction Draft form!`);
  if(DEBUG) console.log(`updating Rookie Draft form...`);
  updateForm(
    LeagueofBrothersFunctions.getGlobalVar("rookieForm"),
    [2]
    );
  if(DEBUG) console.log(`updated Rookie Draft form!`);
  if(DEBUG) console.log(`updating Trade form...`);
  updateForm(
    LeagueofBrothersFunctions.getGlobalVar("tradeForm"),
    [3,4,5,11,12,13]
    );
  if(DEBUG) console.log(`updated Trade form!`);
  if(DEBUG) console.log(`updating Baker Mayfield Award form...`);
  updateForm(
    LeagueofBrothersFunctions.getGlobalVar("bakerForm"),
    [0]
    );
  if(DEBUG) console.log(`updated Baker Mayfield Award form!`);

  if(DEBUG) console.log(`updated forms!`);
}
/**
 * Creates new player sheet and adds it to players obj
 *
 * @param {object} seasons
 * @param {number} year
 * @return {object} returns modified scoring sheet
 */
function createPlayerSpreadsheet(player){
  
  let name = player["Name"];
  let pos = player["Position"];
  let headshot = player["Headshot"];

  //get DATA/Players folder
  let folder = DriveApp.getFolderById(LeagueofBrothersFunctions.getGlobalVar("playerFolder"));
  // Check if folder exists
  if (!folder) {
    throw new Error('Folder not found');
  }
  let imgfolder = DriveApp.getFolderById(LeagueofBrothersFunctions.getGlobalVar("imageFolder"));
  // Check if folder exists
  if (!imgfolder) {
    throw new Error('Folder not found');
  }
  //process headshot
  if(headshot){
      let img = DriveApp.getFileById(headshot);
      img.setSharing(DriveApp.Access.ANYONE, DriveApp.Permission.VIEW);
      img.moveTo(imgfolder);
      headshot = `https://lh3.googleusercontent.com/d/${headshot}`;
      player["Headshot"] = headshot;
  }

  //Create the new spreadsheet
  let sheet = SpreadsheetApp.create(`DATA_${name}`);
  let id = sheet.getId();

  //move it to the data dir
  DriveApp.getFileById(id).moveTo(folder);

  //Rename the default page
  let defaultSheet = sheet.getSheets()[0];
  defaultSheet.setName("Scoring");
  let scoringGid = defaultSheet.getSheetId();
  //Create Stats page
  let statsSheet = sheet.insertSheet("Stats",1);
  let statsGid = statsSheet.getSheetId();

  let playerScores = {
    "Alltime" : {
      "Year" : "Alltime",
      "Points" : "",
      "Starts" : "",
      "Avg" : "",
      "Rank" : "",
      "PosRank" : ""
    }
  };
  playerScores[-1] = {"id" : id, "gid" : 0 };
  let playerStats = LeagueofBrothersFunctions.prepPlayerStatsSheet(player);
  playerStats[-1] = {
    "id" : id,
    "gid" : statsGid
  };

  LeagueofBrothersFunctions.objToGoogleSheets(playerStats, true);
  LeagueofBrothersFunctions.objToGoogleSheets(playerScores, false);

  return {"id" : id, "gid" : statsGid};
}
/**
 * updates the player sheet
 * @param {obj} player
 * @return {object} returns modified player stats sheet
 */
function updatePlayerStats(player){
  let playerStats = LeagueofBrothersFunctions.googleSheetsToObj(player["ID"],player["Stats GID"],true);
  playerStats["name"] = player["Name"];
  playerStats["position"] = player["Position"];
  playerStats["headshot"] = player["Headshot"];
  if(DEBUG) console.log(`updating ${playerStats["name"]} stat sheet...`);
  if(LeagueofBrothersFunctions.objToGoogleSheets(playerStats,true))
    console.log(`updated stat sheet!`);
}
/**
 * updates the specified form
 * @param {string} formId
 * @param {array} indexes
 * @param {array} positions
 * @return {object} returns modified player stats sheet
 */

function updateForm(formId,indexes,positions = undefined){
  let allPlayers = new Array();
  let QBs = new Array();
  let RBs = new Array();
  let WRs = new Array();
  let WRTEs = new Array();
  let TEs = new Array();
  let FLEXes = new Array();
  let DSTs = new Array();
  let Ks = new Array();
  //load arrays
  for(let [index, player] of Object.entries(players)){
    if(index == -1)
      continue;
    if(player["Position"] === "QB") QBs.push(player["Name"]);
    if(player["Position"] === "RB") { RBs.push(player["Name"]); FLEXes.push(player["Name"]); }
    if(player["Position"] === "WR") { WRs.push(player["Name"]); FLEXes.push(player["Name"]); WRTEs.push(player["Name"]); }
    if(player["Position"] === "TE") { TEs.push(player["Name"]); FLEXes.push(player["Name"]); WRTEs.push(player["Name"]); }
    if(player["Position"] === "DST") DSTs.push(player["Name"]);
    if(player["Position"] === "K") Ks.push(player["Name"]);
    allPlayers.push(player["Name"]);
  }
  if(QBs.length < 1) QBs.push("No Players");
  else QBs = QBs.sort();
  if(RBs.length < 1) RBs.push("No Players");
  else RBs = RBs.sort();
  if(WRs.length < 1) WRs.push("No Players");
  else WRs = WRs.sort();
  if(WRTEs.length < 1) WRTEs.push("No Players");
  else WRTEs = WRTEs.sort();
  if(TEs.length < 1) TEs.push("No Players");
  else TEs = TEs.sort();
  if(FLEXes.length < 1) FLEXes.push("No Players");
  else FLEXes = FLEXes.sort();
  if(DSTs.length < 1) DSTs.push("No Players");
  else DSTs = DSTs.sort();
  if(Ks.length < 1) Ks.push("No Players");
  else Ks = Ks.sort();
  if(allPlayers.length < 1) allPlayers.push("No Players");
  else allPlayers = allPlayers.sort();

  //open Form
  let form = FormApp.openById(formId);
  let questions = form.getItems();
  let item;
  let values;

  for(let i = 0; i < indexes.length; i++){
    item = questions[indexes[i]];
    let pos = Array.isArray(positions) && i < positions.length ? positions[i] : "ALL";
    switch(pos){
      case "QB":
        values = QBs;
        break;
      case "RB":
        values = RBs;
        break;
      case "WR":
        values = WRs;
        break;
      case "WRTE":
        values = WRTEs;
        break;
      case "TE":
        values = TEs;
        break;
      case "FLEX":
        values = FLEXes;
        break;
      case "DST":
        values = DSTs;
        break;
      case "K":
        values = Ks;
        break;
      default:
        values = allPlayers;
    }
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