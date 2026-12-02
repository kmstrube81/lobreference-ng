DEBUG = true;
/**
 * Processes form data and adds trade to transaction log
 *
 * @param {object} e
 * @return {null} 
 */
function submitTrade(e) {
  //init vars
  let week,year,aTeam,aPlayer1,aPlayer2,aPlayer3,aPick1,aPick2,aPick3,aCash;
  let bTeam,bPlayer1,bPlayer2,bPlayer3,bPick1,bPick2,bPick3,bCash;
  // do your job here
  try {
    //email sanity check
    let mail = e.response.getRespondentEmail();
    let errFlag = true;
    let approvedSubmitters = LeagueofBrothersFunctions.getApprovedSubmitters("");
    for(let n = 0; n < approvedSubmitters.length; n++){
      if(approvedSubmitters[n] == mail)
        errFlag = false;
    }
    if(errFlag) throw new Error( "Non approved submitter." );

    let answers = e.response.getItemResponses(); //get responses
    for(let i = 0; i < answers.length; i++){ //loop through responses and save them to vars
      //load responses into vars
      switch(answers[i].getItem().getTitle()){
        case "Week":
          week = answers[i].getResponse();
          break;
        case "Year":
          year = answers[i].getResponse();
          break;
        case "Team A":
          aTeam = answers[i].getResponse();
          break;
        case "Team A Sends: Player 1":
          aPlayer1 = answers[i].getResponse();
          break;
        case "Team A Sends: Player 2":
          aPlayer2 = answers[i].getResponse();
          break;
        case "Team A Sends: Player 3":
          aPlayer3 = answers[i].getResponse();
          break;
        case "Team A Sends: Draft Pick 1":
          aPick1 = answers[i].getResponse();
          break;
        case "Team A Sends: Draft Pick 2":
          aPick2 = answers[i].getResponse();
          break;
        case "Team A Sends: Draft Pick 3":
          aPick3 = answers[i].getResponse();
          break;
        case "Team A Sends: Cash":
          aCash = answers[i].getResponse();
          break;
        case "Team B":
          bTeam = answers[i].getResponse();
          break;
        case "Team B Sends: Player 1":
          bPlayer1 = answers[i].getResponse();
          break;
        case "Team B Sends: Player 2":
          bPlayer2 = answers[i].getResponse();
          break;
        case "Team B Sends: Player 3":
          bPlayer3 = answers[i].getResponse();
          break;
        case "Team B Sends: Draft Pick 1":
          bPick1 = answers[i].getResponse();
          break;
        case "Team B Sends: Draft Pick 2":
          bPick2 = answers[i].getResponse();
          break;
        case "Team B Sends: Draft Pick 3":
          bPick3 = answers[i].getResponse();
          break;
        case "Team B Sends: Cash":
          bCash = answers[i].getResponse();
          break;
        default: break;
      }
    }
  } catch (err) {
    throw err;  
  }
  //save votes
  processEntry(week, year, aTeam, bTeam, aCash, bCash, aPlayer1, aPlayer2, aPlayer3, aPick1, aPick2, aPick3, bPlayer1, bPlayer2, bPlayer3, bPick1, bPick2, bPick3);
}
/**
 * Processes form data and adds Rookie Pick to transaction log
 *
 * @param {object} e
 * @return {null} 
 */
function submitRookiePick(e){
  try {
    //email sanity check
    let mail = e.response.getRespondentEmail();
    let errFlag = true;
    let approvedSubmitters = LeagueofBrothersFunctions.getApprovedSubmitters("");
    for(let n = 0; n < approvedSubmitters.length; n++){
      if(approvedSubmitters[n] == mail)
        errFlag = false;
    }
    if(errFlag) throw new Error( "Non approved submitter." );

    let year,team,player;

    let answers = e.response.getItemResponses(); //get responses
    for(let i = 0; i < answers.length; i++){ //loop through responses and save them to vars
      //load responses into vars
      switch(answers[i].getItem().getTitle()){
        case "Year":
          year = answers[i].getResponse();
          break;
        case "Team":
          team = answers[i].getResponse();
          break;
        case "Player":
          player = answers[i].getResponse();
          break;
        default: break;
      }
    }
  } catch (err) {
    throw err;  
  }
  //save votes
  processEntry(0, year, team, "Rookie", 0, "", player);
}
/**
 * Processes form data and adds Rookie Pick to transaction log
 *
 * @param {object} e
 * @return {null} 
 */
function submitKeepers(e){
  try {
    //email sanity check
    let mail = e.response.getRespondentEmail();
    let errFlag = true;
    let approvedSubmitters = LeagueofBrothersFunctions.getApprovedSubmitters("");
    for(let n = 0; n < approvedSubmitters.length; n++){
      if(approvedSubmitters[n] == mail)
        errFlag = false;
    }
    if(errFlag) throw new Error( "Non approved submitter." );

    let year,team;

    let players = {};

    let answers = e.response.getItemResponses(); //get responses
    for(let i = 0; i < answers.length; i++){ //loop through responses and save them to vars
      //load responses into vars
      switch(answers[i].getItem().getTitle()){
        case "Year":
          year = answers[i].getResponse();
          break;
        case "Team":
          team = answers[i].getResponse();
          break;
        case "Keeper #1 Player":
          player = answers[i].getResponse();
          players[player] = {"name" : player};
          break;
        case "Keeper #1 Cost":
          cost = answers[i].getResponse();
          players[player].cost = cost;
          break;
        case "Keeper #2 Player":
          player = answers[i].getResponse();
          if(player)
            players[player] = {"name" : player};
          break;
        case "Keeper #2 Cost":
          cost = answers[i].getResponse();
          if(player)
            players[player].cost = cost;
          break;
        case "Keeper #3 Player":
          player = answers[i].getResponse();
          if(player)
            players[player] = {"name" : player};
          break;
        case "Keeper #3 Cost":
        if(player){
            cost = answers[i].getResponse();
            players[player].cost = cost;
          }
          break;
        default: break;
      }
    }
  } catch (err) {
    throw err;  
  }
  //save votes
  for(let player of Object.values(players)){
    processEntry(0, year, team, "Keeper", player.cost, "", player.name,);
  }
}
/**
 * Processes form data and adds Auction Pick to transaction log
 *
 * @param {object} e
 * @return {null} 
 */
function submitAuctionPicks(e){
  try {
    //email sanity check
    let mail = e.response.getRespondentEmail();
    let errFlag = true;
    let approvedSubmitters = LeagueofBrothersFunctions.getApprovedSubmitters("");
    for(let n = 0; n < approvedSubmitters.length; n++){
      if(approvedSubmitters[n] == mail)
        errFlag = false;
    }
    if(errFlag) throw new Error( "Non approved submitter." );

    let year,team;
    let x = 0;
    let players = {};

    let answers = e.response.getItemResponses(); //get responses
    for(let i = 0; i < answers.length; i++){ //loop through responses and save them to vars
      //load responses into vars
     switch(answers[i].getItem().getTitle()){
        case "Year":
          year = answers[i].getResponse();
          break;
        case "Team":
          team = answers[i].getResponse();
          break;
        case `Auction Player ${x}`:
          player = answers[i].getResponse();
          if(player)
            players[x] = {"name" : player};
          break;
        case `Auction Player ${x} Cost`:
          if(player){
            cost = answers[i].getResponse();
            players[x].cost = cost;
          }
          x++;
          break;
        default: break;
      }
    }
  } catch (err) {
    throw err;  
  }
  //save votes
  for(let player of Object.values(players)){
    processEntry(0, year, team, "Auction", player.cost, "", player.name,);
  }
}
/**
 * Adds annual bank deposits to transaction log
 *
 * @return {null}
 */
function auctionDraftDeposit(){

  let year = 2025;
  let cash = 600;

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
  }

  for(let [index,team] of Object.Entries(teams)){
    if(index == -1)
      continue;
    processEntry(-1,year,team["Name"],"Bank","",cash);
  }
}
/**
 * Adds transaction to log
 *
 * @param {number} week
 * @param {number} year
 * @param {string} aTeam
 * @param {string} bTeam
 * @param {string} aCost
 * @param {string} bCost
 * @param {string} aPlayer1
 * @param {string} aPlayer2
 * @param {string} aPlayer3
 * @param {string} aPicks1
 * @param {string} aPicks2
 * @param {string} aPicks3
 * @param {string} bPlayer1
 * @param {string} bPlayer2
 * @param {string} bPlayer3
 * @param {string} bPicks1
 * @param {string} bPicks2
 * @param {string} bPicks3
 * @return {null} 
 */
function processEntry(week, year, aTeam, bTeam, aCost = "", bCost = "", aPlayer1 = "", aPlayer2 = "", aPlayer3 = "", aPicks1 = "", aPicks2 = "", aPicks3 = "", bPlayer1 = "", bPlayer2 = "", bPlayer3 = "", bPicks1 = "", bPicks2 = "", bPicks3 = ""){
  //open awards spreadsheet
  let transactions = LeagueofBrothersFunctions.googleSheetsToObj(LeagueofBrothersFunctions.getGlobalVar("transactionsIndexID"),0);

  if(DEBUG) console.log("Getting ID Number from latest transactions");
  let id = Math.max(...Object.keys(transactions).map(Number));
  if(DEBUG) console.log(`Last item in log is ID:${id}`);
  id++;

  let aPlayers = "";
  if(aPlayer1) aPlayers = aPlayers == "" ? aPlayer1 : aPlayers + " | " + aPlayer1;
  if(aPlayer2) aPlayers = aPlayers == "" ? aPlayer2 : aPlayers + " | " + aPlayer2;
  if(aPlayer3) aPlayers = aPlayers == "" ? aPlayer3 : aPlayers + " | " + aPlayer3;
  let aPicks = "";
  if(aPicks1) aPicks = aPicks == "" ? aPicks1 : aPicks + " | " + aPicks1;
  if(aPicks2) aPicks = aPicks == "" ? aPicks2 : aPicks + " | " + aPicks2;
  if(aPicks3) aPicks = aPicks == "" ? aPicks3 : aPicks + " | " + aPicks3;

  let bPlayers = "";
  if(bPlayer1) bPlayers = bPlayers == "" ? bPlayer1 : bPlayers + " | " + bPlayer1;
  if(bPlayer2) bPlayers = bPlayers == "" ? bPlayer2 : bPlayers + " | " + bPlayer2;
  if(bPlayer3) bPlayers = bPlayers == "" ? bPlayer3 : bPlayers + " | " + bPlayer3;
  let bPicks = "";
  if(bPicks1) bPicks = bPicks == "" ? bPicks1 : bPicks + " | " + bPicks1;
  if(bPicks2) bPicks = bPicks == "" ? bPicks2 : bPicks + " | " + bPicks2;
  if(bPicks3) bPicks = bPicks == "" ? bPicks3 : bPicks + " | " + bPicks3;
  
  transactions[id] = {
    "transactionid" : id,
    "week" : week,
    "year" : year,
    "party a" : aTeam,
    "party a players" : aPlayers,
    "party a cash" : aCost,
    "party a picks" : aPicks,
    "party b" : bTeam,
    "party b players" : bPlayers,
    "party b cash" : bCost,
    "party b picks" : bPicks
  };
  if(LeagueofBrothersFunctions.objToGoogleSheets(transactions,false,true,false))
    console.log("Updated Transaction Histories!");
}
/* auction forfietures, should be defunct
function auctionDraftForfeitures(year){
  var tranId = "19heyNbqTXKXR7pYh8mB0PShnIcjp9AFRRXOR2ppRmaY";

  var tranSS = getSheetByGid(SpreadsheetApp.openById(tranId),0);
  var row = tranSS.getLastRow();

  var tran = tranSS.getDataRange().offset(1, 0, row - 1).getValues();

  var teams = {};

  const notTeams = new Array("Bank", "Keeper", "Auction", "Rookie");
  for(let line of tran){

    let week = line[1];
    let lineYear = line[2];
    let teamA = line[3];
    let cashA = !isNaN(parseInt(line[5])) ? parseInt(line[5]) : 0;
    let teamB = line[7];
    let cashB = !isNaN(parseInt(line[9])) ? parseInt(line[9]) : 0;

    if(lineYear > year)
      continue;
    if(lineYear == year && week > 0)
      continue;

    if(notTeams.indexOf(teamA) === -1){
      if(!teams[teamA])
        teams[teamA] = 0;
      teams[teamA] += cashB;
      teams[teamA] -= cashA;
    }

    if(notTeams.indexOf(teamB) === -1){
      if(!teams[teamB])
        teams[teamB] = 0;
      teams[teamB] += cashA;
      teams[teamB] -= cashB;
    }
  }
  for(let [name, cash] of Object.entries(teams)){
    tranSS.getRange(row+1,1,1,11).setValues([[row, 0, year, name, "", cash, "", "Bank", "", "", "" ]]);
    row++
  }
}
*/