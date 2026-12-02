//set debug
const DEBUG = false;
//load players
let players;
let playersIndexID = LeagueofBrothersFunctions.getGlobalVar("playersIndexID");
let playersScoringGID = LeagueofBrothersFunctions.getGlobalVar("playersScoringGID");
let playersScoringChampionshipGID = LeagueofBrothersFunctions.getGlobalVar("playersScoringChampionshipGID");
let playersScoringPlayoffsGID = LeagueofBrothersFunctions.getGlobalVar("playersScoringPlayoffsGID");
try {
  if(DEBUG) console.log("Loading Players....");
  players = LeagueofBrothersFunctions.googleSheetsToObj(playersIndexID);
} catch (error) {
  if(DEBUG ) console.log(error.message);
}
//Load Seasons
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
  for(let [index,team] of Object.entries(teams)){
    if(index == -1)
      continue;
    teams[team["Short Code"]] = team;
  }
} catch (error) {
  if(DEBUG ) console.log(error.message);
}
/**
 * processes specified form response to add boxscore and related functions
 *
 * @param {object} google forms response object
 * @return {boolean} returns true if successful or false otherwise
 */
function addBoxscore(form) {
  let attempts = 0;
  //wait for vars to load
  while (!seasons || !teams || !players){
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
  //init boxscore Obj
  if(DEBUG) console.log("Initializing Box Score Object...");
  let boxscore =  initBoxscoreObj();

  //init vars
  let points;
  let year;
  let playerName;
  let pos;
  let awayScore = 0;
  let homeScore = 0;



  if(DEBUG) console.log("Processing form responses...");
  answers = form.response.getItemResponses(); //get responses
  for(i = 0; i < answers.length; i++){ //loop through responses
    //load responses into vars
    let question = answers[i].getItem().getTitle();
    if(DEBUG) console.log(`Processing Question: ${question}`);
    switch(question){ //Do the following for each question
      case "Week":
        boxscore =
        setBoxscoreObj(
          boxscore,
          "Week",
          parseInt(answers[i].getResponse())
        );
        break;
      case "Year":
        year = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "Year",
          year 
        );
        break;
      case "Away Team":
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "Away Team",
          answers[i].getResponse()
        );
        break;
      case "Away QB":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayqb Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `awayqb Player Position`,
          pos
        );
        break;
      case "Away RB":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayrb Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `awayrb Player Position`,
          pos
        );
        break;
      case "Away WR1":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awaywr1 Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `awaywr1 Player Position`,
          pos
        );
        break;
      case "Away WR2":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awaywr2 Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `awaywr2 Player Position`,
          pos
        );
        break;
      case "Away TE":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayte Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `awayte Player Position`,
          pos
        );
        break;
      case "Away FLEX1":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayflex1 Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `awayflex1 Player Position`,
          pos
        );
        break;
      case "Away FLEX2":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayflex2 Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `awayflex2 Player Position`,
          pos
        );
        break;
      case "Away DST":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awaydst Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `awaydst Player Position`,
          pos
        );
        break;
      case "Away K":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayk Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `awayk Player Position`,
          pos
        );
        break;
      case "Away QB Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayqb Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away RB Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayrb Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away WR1 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awaywr1 Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away WR2 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awaywr2 Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away TE Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayte Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away FLEX1 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayflex1 Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away FLEX2 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayflex2 Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away DST Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awaydst Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away K Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "awayk Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Home Team":
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "Home Team",
          answers[i].getResponse()
        );
        break;
      case "Home QB":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homeqb Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `homeqb Player Position`,
          pos
        );
        break;
      case "Home RB":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homerb Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `homerb Player Position`,
          pos
        );
        break;
      case "Home WR1":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homewr1 Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `homewr1 Player Position`,
          pos
        );
        break;
      case "Home WR2":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homewr2 Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `homewr2 Player Position`,
          pos
        );
        break;
      case "Home TE":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homete Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `homete Player Position`,
          pos
        );
        break;
      case "Home FLEX1":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homeflex1 Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `homeflex1 Player Position`,
          pos
        );
        break;
      case "Home FLEX2":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homeflex2 Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `homeflex2 Player Position`,
          pos
        );
        break;
      case "Home DST":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homedst Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `homedst Player Position`,
          pos
        );
        break;
      case "Home K":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homek Player Name",
          playerName
        );
        boxscore = setBoxscoreObj(
          boxscore,
          `homek Player Position`,
          pos
        );
        break;
      case "Home QB Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homeqb Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home RB Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homerb Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home WR1 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homewr1 Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home WR2 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homewr2 Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home TE Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homete Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home FLEX1 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homeflex1 Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home FLEX2 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homeflex2 Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home DST Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homedst Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home K Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setBoxscoreObj(
          boxscore,
          "homek Points",
          points
        );
        homeScore = homeScore + points;
        break;
      default: break;
    }
  }
  
  let keys = Object.keys(boxscore["Entries"]);
  
  if(!seasons[year])
    seasons = createNewSeason(year);

  let hfa = seasons[year]["HFA"];
  //set away and home scores
  if(DEBUG) console.log("Setting Away Score...");
  boxscore = 
          setBoxscoreObj(
            boxscore,
            "Away Team Score",
            awayScore
          );
  if(DEBUG) console.log("Setting Home Score...");
  boxscore = 
          setBoxscoreObj(
            boxscore,
            "Home Team Score",
            homeScore + hfa
          );
  
  //loading existing boxscores
  let boxscores,boxscoresFinals;
  try {
    if(DEBUG) console.log("Loading Existing Boxscores....");
    let id = LeagueofBrothersFunctions.getGlobalVar("boxscoreID");
    let gid = LeagueofBrothersFunctions.getGlobalVar("boxscoreFinalsGID");
    boxscores = LeagueofBrothersFunctions.googleSheetsToObj(id, 0, false, true, 9);
    boxscoresFinals = LeagueofBrothersFunctions.googleSheetsToObj(id, gid);
  } catch (error){
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log("Getting ID Number from latest boxscore");
  let idkeys = Object.keys(boxscoresFinals);
  let id = Math.max(...idkeys.map(Number));
  if(DEBUG) console.log(`Last item in log is ID:${id}`);
  let bskeys = Object.keys(boxscores);
  let bsids = bskeys.filter(function(item) { return item != -1; });
  bsids = bsids.map(function(item) { return parseInt(item.split('bs')[1]); });
  let bsid = Math.max(...bsids); 
  if(DEBUG) console.log(`Last item in log is BSID:${bsid}`);
  id++;
  //insert id into boxscore obj
  boxscore = setBoxscoreObj(
            boxscore,
            `ID`,
            id
    );
  for( let key of keys){ //loop through keys
    bsid++;
    if(DEBUG) console.log(`slot: ${key}, Game ID: ${id}, ID: bs${bsid}`);
    boxscore = setBoxscoreObj(
            boxscore,
            `${key} ID`,
            `bs${bsid}`
    );
  }
  if(DEBUG) console.log("Appending current box score final to the rest...");
  boxscores = { ...boxscores, ...LeagueofBrothersFunctions.objKeySwap(boxscore["Entries"],'ID')};
  boxscoresFinals[id] = boxscore["Finals"];

  let scores;
  try {
    if(DEBUG) console.log("Loading All time Scores....");
    scores = LeagueofBrothersFunctions.googleSheetsToObj(playersIndexID,playersScoringGID,false,true,1);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Processing Scores. Adding year ${year} if necessary...`);
  scores = addHeader(scores, year);
  //make a distinct copy for later comparison
  let oldScores = JSON.parse(JSON.stringify(scores));
  scores = addAllTimeScores(scores, boxscore);
  let changedPlayers = LeagueofBrothersFunctions.compareObjects(scores, oldScores);
  if(DEBUG) console.log(`Finished Processing All Time Scores. ${changedPlayers.length} total updated records!`);
  let seasonScores;
  if(DEBUG) console.log(`Loading ${year} scores...`);
  try {
    seasonScores = LeagueofBrothersFunctions.googleSheetsToObj(seasons[year]["ID"],0,false,true,1);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  //make a distinct copy for later comparison
  let oldSeasonScores = JSON.parse(JSON.stringify(seasonScores));

  seasonScores = addSeasonScores(seasonScores, boxscore, scores);

  changedPlayers = LeagueofBrothersFunctions.compareObjects(seasonScores, oldSeasonScores, changedPlayers);
  if(DEBUG) console.log(`Finished Processing ${year} Scores. ${changedPlayers.length} total updated records!`);
  let seasonStats;
  if(DEBUG) console.log(`Loading ${year} scores...`);
  try {
    seasonStats = LeagueofBrothersFunctions.googleSheetsToObj(seasons[year]["ID"],seasons[year]["Standings GID"],true);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Updating ${year} Stats...`);
  seasonStats = updateSeasonStats(seasonStats,boxscore);
  if(DEBUG) console.log(`Finished Processing ${year} Stats!`);
  let awayTeamScores;
  if(DEBUG) console.log(`Loading ${boxscore["Finals"]["Away Team"]} scores...`);
  try {
    awayTeamScores = LeagueofBrothersFunctions.googleSheetsToObj(teams[boxscore["Finals"]["Away Team"]]["ID"],0,false,true,1);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  //make a distinct copy for later comparison
  let oldAwayTeamScores = JSON.parse(JSON.stringify(awayTeamScores));

  awayTeamScores = addTeamScores(awayTeamScores, boxscore, scores, seasonScores, "away");

  changedPlayers = LeagueofBrothersFunctions.compareObjects(awayTeamScores, oldAwayTeamScores, changedPlayers);
  if(DEBUG) console.log(`Finished Processing ${boxscore["Finals"]["Away Team"]} Scores!`);
  let homeTeamScores;
  if(DEBUG) console.log(`Loading ${boxscore["Finals"]["Home Team"]} stats...`);
  try {
    homeTeamScores = LeagueofBrothersFunctions.googleSheetsToObj(teams[boxscore["Finals"]["Home Team"]]["ID"],0,false,true,1);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  //make a distinct copy for later comparison
  let oldHomeTeamScores = JSON.parse(JSON.stringify(homeTeamScores));

  homeTeamScores = addTeamScores(homeTeamScores, boxscore, scores, seasonScores, "home");

  changedPlayers = LeagueofBrothersFunctions.compareObjects(homeTeamScores, oldHomeTeamScores, changedPlayers);
  if(DEBUG) console.log(`Finished Processing ${boxscore["Finals"]["Home Team"]} Scores!`);
  let awayTeamStats;
  if(DEBUG) console.log(`Loading ${boxscore["Finals"]["Away Team"]} scores...`);
  try {
    awayTeamStats = LeagueofBrothersFunctions.googleSheetsToObj(teams[boxscore["Finals"]["Away Team"]]["ID"],teams[boxscore["Finals"]["Away Team"]]["Stats GID"],true);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  
  awayTeamStats = updateTeamStats(awayTeamStats, boxscore, "Away Team");
  if(DEBUG) console.log(`Finished Processing ${boxscore["Finals"]["Away Team"]} Stats!`);
  let homeTeamStats;
  if(DEBUG) console.log(`Loading ${boxscore["Finals"]["Home Team"]} stats...`);
  try {
    homeTeamStats = LeagueofBrothersFunctions.googleSheetsToObj(teams[boxscore["Finals"]["Home Team"]]["ID"],teams[boxscore["Finals"]["Home Team"]]["Stats GID"],true);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  
  homeTeamStats = updateTeamStats(homeTeamStats, boxscore, "Home Team");
  if(DEBUG) console.log(`Finished Processing ${boxscore["Finals"]["Home Team"]} Stats!`);

  let owners;
  if(DEBUG) console.log(`Loading Owners...`);
  try {
    owners = LeagueofBrothersFunctions.googleSheetsToObj(LeagueofBrothersFunctions.getGlobalVar("ownersID"));
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Updating Owners Stats!`);
  let awayOwner,awayOwnerStats;
  for(let [name, owner] of Object.entries(owners)){
    if(name == -1)
      continue;
    if(DEBUG) console.log(`Confirming Ownership history for ${owner["name"]} for team ${boxscore["Finals"]["Away Team"]}`);
    if(LeagueofBrothersFunctions.confirmOwnershipHistory(boxscore["Finals"]["Week"], boxscore["Finals"]["Year"],owner["ownership history"],teams[boxscore["Finals"]["Away Team"]]["Short Code"])){
      awayOwner = owner;
      break;
    }
  }
  if(DEBUG) console.log(`Loading Away Team Owner...`);
  try {
    awayOwnerStats = LeagueofBrothersFunctions.googleSheetsToObj(awayOwner["id"],0,true);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Updating ${awayOwner["name"]} Stats!`);
  awayOwnerStats = updateOwnerStats(awayOwnerStats, boxscore, "Away Team");
  if(DEBUG) console.log(`Finished Updating ${awayOwner["name"]} Stats!`);
  let homeOwner,homeOwnerStats;
  for(let [name,owner] of Object.entries(owners)){
    if(name == -1)
      continue;
    if(DEBUG) console.log(`Confirming Ownership history for ${owner["name"]} for team ${boxscore["Finals"]["Home Team"]}`);
    if(LeagueofBrothersFunctions.confirmOwnershipHistory(boxscore["Finals"]["Week"], boxscore["Finals"]["Year"],owner["ownership history"],teams[boxscore["Finals"]["Home Team"]]["Short Code"])){
      homeOwner = owner;
      break;
    }
  }
  if(DEBUG) console.log(`Loading Home Team Owner...`);
  try {
    homeOwnerStats = LeagueofBrothersFunctions.googleSheetsToObj(homeOwner["id"],0,true);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Updating ${homeOwner["name"]} Stats!`);
  homeOwnerStats = updateOwnerStats(homeOwnerStats, boxscore, "Home Team");

  let playerSheets = {};

  for(let key of keys){
    let playerName = boxscore["Entries"][key]["Player Name"];
    let playerScores,playerStats;
    try{
      if(DEBUG) console.log(`Loading ${key}: ${playerName}...`);
      playerScores = LeagueofBrothersFunctions.googleSheetsToObj(players[playerName]["ID"]);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
    if(DEBUG) console.log(`Updating ${key}: ${playerName} Scores...`);
    playerScores = addPlayerScores(playerScores, boxscore, scores, seasonScores, key);
    try{
      if(DEBUG) console.log(`Loading ${key}: ${playerName} Stats...`);
      playerStats = LeagueofBrothersFunctions.googleSheetsToObj(players[playerName]["ID"],players[playerName]["Stats GID"],true);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
    if(DEBUG) console.log(`Updating ${key}: ${playerName} Stats...`);
    playerStats = updatePlayerStats(playerStats, boxscore, scores, key);
    playerSheets[playerName] = { "name" : playerName,
                                 "scores" : playerScores,
                                 "stats" : playerStats };
    changedPlayers = changedPlayers.filter(item => item !== playerName);
  }
  if(DEBUG) console.log(`Finished Processing Player Scores. ${changedPlayers.length} total updated records!`);
  
  if(DEBUG) console.log("Saving data to Google Sheets...");
  console.log("Attempting to save Boxscore Entries data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(boxscores, false, true, false));
    console.log("Success saving Boxscore Entries data to Google Sheets!");
  console.log("Attempting to save Boxscore Finals data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(boxscoresFinals, false, true, false));
    console.log("Success saving Box Score Finals data to Google Sheets!");
  console.log("Attempting to save All time Scores data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(scores, false, true));
    console.log("Success saving All Time Scores data to Google Sheets!");
  console.log("Attempting to save Season Scores data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(seasonScores, false, true));
    console.log("Success saving Season Scores data to Google Sheets!");
  console.log("Attempting to save Season Stats data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(seasonStats, true));
    console.log("Success saving Season Stats data to Google Sheets!");
  console.log("Attempting to save away Team Scores data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(awayTeamScores, false, true));
    console.log("Success saving away Team Scores data to Google Sheets!");
  console.log("Attempting to save away Team Stats data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(awayTeamStats, true));
    console.log("Success saving away Team Stats data to Google Sheets!");
  console.log("Attempting to save home Team data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(homeTeamScores, false, true));
    console.log("Success saving home Team Scores data to Google Sheets!");
  console.log("Attempting to save home Team Stats data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(homeTeamStats, true));
    console.log("Success saving Home Team Stats data to Google Sheets!");
  console.log("Attempting to save Away Team Owner Stats data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(awayOwnerStats, true));
    console.log("Success saving away Team Owner Stats data to Google Sheets!");
  console.log("Attempting to save Home Team Owner Stats data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(homeOwnerStats, true));
    console.log("Success saving Home Team Owner Stats data to Google Sheets!"); 
  for(let player of Object.values(playerSheets)){
    console.log(`Attempting to save ${player.name} Player Score data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(player.scores, false, true));
      console.log(`Success saving ${player.name} Player Score data to Google Sheets!`);
    console.log(`Attempting to save ${player.name} Player Stat data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(player.stats, true));
      console.log(`Success saving ${player.name} Player Stat data to Google Sheets!`);
  }
  if(DEBUG) console.log("Marking extra player data for update...");
  for(let player of changedPlayers){
    let playerName = player;
    players[playerName]["Ranked"] = 1;
  }

  if(LeagueofBrothersFunctions.objToGoogleSheets(players))
    console.log(`Marked players for rank updates!`);    
  
  if(DEBUG) console.log("Saved all data to Google Sheets! Ending Execution!");
  
  return true;
}
/**
 * processes specified form response to update boxscore and related functions
 *
 * @param {object} google forms response object
 * @return {boolean} returns true if successful or false otherwise
 */
function updateBoxscore(form){
  let attempts = 0;
  //wait for vars to load
  while (!seasons || !teams || !players){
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

  let bsid,week,year,awayTeam,homeTeam,playerName,score;
  if(DEBUG) console.log("Processing form responses...");
  answers = form.response.getItemResponses(); //get responses
  for(i = 0; i < answers.length; i++){ //loop through responses
    //load responses into vars
    let question = answers[i].getItem().getTitle();
    if(DEBUG) console.log(`Processing Question: ${question}`);
    switch(question){ //Do the following for each question
      case "Box Score Entry ID":
        bsid = answers[i].getResponse();
        break;
      case "Week":
        week = !isNaN(parseInt(answers[i].getResponse())) ? parseInt(answers[i].getResponse()) : answers[i].getResponse();
        break;
      case "Year":
        year = !isNaN(parseInt(answers[i].getResponse())) ? parseInt(answers[i].getResponse()) : answers[i].getResponse();
        break;
      case "Away Team":
        awayTeam = answers[i].getResponse();
        break;
      case "Home Team":
        homeTeam = answers[i].getResponse();
        break;
      case "Player Name":
        playerName = answers[i].getResponse();
        break;
      case "Score":
        score = !isNaN(parseInt(answers[i].getResponse())) ? parseInt(answers[i].getResponse()) : answers[i].getResponse();
        break;
    }
  }
  if(DEBUG) console.log(`Loading existing boxscores...`);
  let boxscoresEntries,boxscoresFinals;
  try {
    if(DEBUG) console.log("Loading Existing Boxscores....");
    let id = LeagueofBrothersFunctions.getGlobalVar("boxscoreID");
    let gid = LeagueofBrothersFunctions.getGlobalVar("boxscoreFinalsGID");
    boxscoresEntries = LeagueofBrothersFunctions.googleSheetsToObj(id, 0, false, true, 9);
    boxscoresFinals = LeagueofBrothersFunctions.googleSheetsToObj(id, gid);
  } catch (error){
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Loadings ${bsid}...`);
  let oldBoxscore = initBoxscoreObj(bsid,boxscoresEntries,boxscoresFinals);
  if(DEBUG) console.log(`initializing changes...`);
  let changes = {
    "Entries" : JSON.parse(JSON.stringify(oldBoxscore["Entries"])),
    "Finals" : JSON.parse(JSON.stringify(oldBoxscore["Finals"])),
    "Scores" : {},
    "Teams" : { "Scores" : {}, "Stats" : {} },
    "Players" : { "Scores" : {}, "Stats" : {} },
    "Seasons" : { "Scores" : {}, "Standings" : {} },
    "Owners" : {}
  };
  let oldWeek = oldBoxscore["Finals"]["Week"];
  let oldYear = oldBoxscore["Finals"]["Year"];
  let oldAwayTeam = oldBoxscore["Finals"]["Away Team"];
  let oldHomeTeam = oldBoxscore["Finals"]["Home Team"];
  let oldPlayerName = boxscoresEntries[bsid]["Player Name"];
  let oldScore = boxscoresEntries[bsid]["Points"];
  week = week ? week : oldWeek;
  year = year ? year : oldYear;
  if(!seasons[year])
    seasons = createNewSeason(year);
  awayTeam = awayTeam ? awayTeam : oldAwayTeam;
  homeTeam = homeTeam ? homeTeam : oldHomeTeam;
  playerName = playerName ? playerName : oldPlayerName;
  score = score ? score : oldScore;
  
  if(DEBUG) console.log(`Updating boxscore...`);
  if(week)
    changes =
      setBoxscoreObj(
        changes,
        "Week",
        week
      );
  if(year)
    changes =
      setBoxscoreObj(
        changes,
        "Year",
        year 
      );
  if(awayTeam)
    changes = 
      setBoxscoreObj(
        changes,
        "Away Team",
        awayTeam
      );
  if(homeTeam)
    changes = 
      setBoxscoreObj(
        changes,
        "Home Team",
        homeTeam
      );
  if(score)
    changes = 
      setBoxscoreObj(
        changes,
        `${boxscoresEntries[bsid]["Position"]} Points`,
        score
      );
  if(playerName != oldPlayerName)
    changes = 
      setBoxscoreObj(
        changes,
        `${boxscoresEntries[bsid]["Position"]} Player Name`,
        playerName
      );
  let keys = Object.keys(changes["Entries"]);
  try {
    if(DEBUG) console.log("Loading All time Scores....");
    changes["Scores"] = LeagueofBrothersFunctions.googleSheetsToObj(playersIndexID,playersScoringGID,false,true,1);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Undoing previous Alltime scores from old boxscores...`);
  changes["Scores"] = removeAllTimeScores(changes["Scores"], oldBoxscore);
  if(DEBUG) console.log(`Updating Alltime scores from new boxscores...`);
  if(DEBUG) console.log(`Processing Scores. Adding year ${year} if necessary...`);
  let oldScores = JSON.parse(JSON.stringify(changes["Scores"]));
  changes["Scores"] = addHeader(changes["Scores"], year);
  changes["Scores"] = addAllTimeScores(changes["Scores"],changes);
  let changedPlayers = LeagueofBrothersFunctions.compareObjects(changes["Scores"], oldScores);
  if(DEBUG) console.log(`Finished Processing All Time Scores. ${changedPlayers.length} total updated records!`);
  if(DEBUG) console.log(`Loading ${oldYear} scores...`);
  try {
    changes["Seasons"]["Scores"][oldYear] = LeagueofBrothersFunctions.googleSheetsToObj(seasons[oldYear]["ID"],0,false,true,1);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Loading ${oldYear} standings...`);
  try {
    changes["Seasons"]["Standings"][oldYear] = LeagueofBrothersFunctions.googleSheetsToObj(seasons[oldYear]["ID"],seasons[oldYear]["Standings GID"],true);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  //make a distinct copy for later comparison
  let oldSeasonScores = JSON.parse(JSON.stringify(changes["Seasons"]["Scores"][oldYear]));

  changes["Seasons"]["Scores"][oldYear] = removeSeasonScores(changes["Seasons"]["Scores"][oldYear], oldBoxscore, changes["Scores"]);

  changedPlayers = LeagueofBrothersFunctions.compareObjects(changes["Seasons"]["Scores"][oldYear], oldSeasonScores, changedPlayers);

  if(DEBUG) console.log(`Updating ${oldYear} Standings...`);
  changes["Seasons"]["Standings"][oldYear] = removeSeasonStats(changes["Seasons"]["Standings"][oldYear],oldBoxscore);

  if(oldYear != year){
    try {
      changes["Seasons"]["Scores"][year] = LeagueofBrothersFunctions.googleSheetsToObj(seasons[year]["ID"],0,false,true,1);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
    try {
      changes["Seasons"]["Standings"][year] = LeagueofBrothersFunctions.googleSheetsToObj(seasons[year]["ID"],seasons[year]["Standings GID"],true);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
  }
  oldSeasonScores = JSON.parse(JSON.stringify(changes["Seasons"]["Scores"][year]));
  changes["Seasons"]["Scores"][year] = addSeasonScores(changes["Seasons"]["Scores"][year],changes,changes["Scores"]);

  changedPlayers = LeagueofBrothersFunctions.compareObjects(changes["Seasons"]["Scores"][year], oldSeasonScores, changedPlayers);

  if(DEBUG) console.log(`Finished Processing ${year} Scores. ${changedPlayers.length} total updated records!`);
  if(DEBUG) console.log(`Updating ${year} Standings...`);
  changes["Seasons"]["Standings"][year] = updateSeasonStats(changes["Seasons"]["Standings"][year],changes);
  
  if(DEBUG) console.log(`Finished Processing ${year} Stats!`);

  if(DEBUG) console.log(`Loading ${oldAwayTeam} scores...`);
  try {
    changes["Teams"]["Scores"][oldAwayTeam] = LeagueofBrothersFunctions.googleSheetsToObj(teams[oldAwayTeam]["ID"],0,false,true,1);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Loading ${oldAwayTeam} stats...`);
  try {
    changes["Teams"]["Stats"][oldAwayTeam] = LeagueofBrothersFunctions.googleSheetsToObj(teams[oldAwayTeam]["ID"],teams[oldAwayTeam]["Stats GID"],true);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }  
  //make a distinct copy for later comparison
  let oldAwayTeamScores = JSON.parse(JSON.stringify(changes["Teams"]["Scores"][oldAwayTeam]));

  changes["Teams"]["Scores"][oldAwayTeam] = addTeamScores(changes["Teams"]["Scores"][oldAwayTeam], changes, changes["Scores"], changes["Seasons"]["Scores"][year], "away");

  changedPlayers = LeagueofBrothersFunctions.compareObjects(changes["Teams"]["Scores"][oldAwayTeam], oldAwayTeamScores, changedPlayers);

  changes["Teams"]["Stats"][oldAwayTeam] = removeTeamStats(changes["Teams"]["Stats"][oldAwayTeam], oldBoxscore, "Away Team");
  if(DEBUG) console.log(`Finished Processing ${oldAwayTeam} Stats!`);

  if(oldAwayTeam != awayTeam){
    if(DEBUG) console.log(`Loading ${awayTeam} scores...`);
    try {
      changes["Teams"]["Scores"][awayTeam] = LeagueofBrothersFunctions.googleSheetsToObj(teams[awayTeam]["ID"],0,false,true,1);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
    if(DEBUG) console.log(`Loading ${awayTeam} stats...`);
    try {
      changes["Teams"]["Stats"][awayTeam] = LeagueofBrothersFunctions.googleSheetsToObj(teams[awayTeam]["ID"],teams[awayTeam]["Stats GID"],true);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
  }
  oldAwayTeamScores = JSON.parse(JSON.stringify(changes["Teams"]["Scores"][awayTeam]));

  changes["Teams"]["Scores"][awayTeam] = addTeamScores(changes["Teams"]["Scores"][awayTeam], changes, changes["Scores"], changes["Seasons"]["Scores"][year], "away");

  changedPlayers = LeagueofBrothersFunctions.compareObjects(changes["Teams"]["Scores"][awayTeam], oldAwayTeamScores, changedPlayers);

  changes["Teams"]["Stats"][awayTeam] = updateTeamStats(changes["Teams"]["Stats"][awayTeam], changes, "Away Team");
  if(DEBUG) console.log(`Finished Processing ${awayTeam} Stats!`);

  if(!(oldHomeTeam in changes["Teams"]["Scores"])){
    if(DEBUG) console.log(`Loading ${oldHomeTeam} scores...`);
    try {
      changes["Teams"]["Scores"][oldHomeTeam] = LeagueofBrothersFunctions.googleSheetsToObj(teams[oldHomeTeam]["ID"],0,false,true,1);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
    if(DEBUG) console.log(`Loading ${oldHomeTeam} stats...`);
    try {
      changes["Teams"]["Stats"][oldHomeTeam] = LeagueofBrothersFunctions.googleSheetsToObj(teams[oldHomeTeam]["ID"],teams[oldHomeTeam]["Stats GID"],true);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
  }
  //make a distinct copy for later comparison
  let oldHomeTeamScores = JSON.parse(JSON.stringify(changes["Teams"]["Scores"][oldHomeTeam]));

  changes["Teams"]["Scores"][oldHomeTeam] = addTeamScores(changes["Teams"]["Scores"][oldHomeTeam], changes, changes["Scores"], changes["Seasons"]["Scores"][year], "home");

  changedPlayers = LeagueofBrothersFunctions.compareObjects(changes["Teams"]["Scores"][oldHomeTeam], oldHomeTeamScores, changedPlayers);

  changes["Teams"]["Stats"][oldHomeTeam] = removeTeamStats(changes["Teams"]["Stats"][oldHomeTeam], oldBoxscore, "Home Team");
  if(DEBUG) console.log(`Finished Processing ${oldHomeTeam} Stats!`);

  if(!(homeTeam in changes["Teams"]["Scores"])){
    if(DEBUG) console.log(`Loading ${homeTeam} scores...`);
    try {
      changes["Teams"]["Scores"][homeTeam] = LeagueofBrothersFunctions.googleSheetsToObj(teams[homeTeam]["ID"],0,false,true,1);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
    if(DEBUG) console.log(`Loading ${homeTeam} stats...`);
    try {
      changes["Teams"]["Stats"][homeTeam] = LeagueofBrothersFunctions.googleSheetsToObj(teams[homeTeam]["ID"],teams[homeTeam]["Stats GID"],true);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
  }
  oldHomeTeamScores = JSON.parse(JSON.stringify(changes["Teams"]["Scores"][homeTeam]));

  changes["Teams"]["Scores"][homeTeam] = addTeamScores(changes["Teams"]["Scores"][homeTeam], changes, changes["Scores"], changes["Seasons"]["Scores"][year], "home");

  changedPlayers = LeagueofBrothersFunctions.compareObjects(changes["Teams"]["Scores"][homeTeam], oldHomeTeamScores, changedPlayers);

  changes["Teams"]["Stats"][homeTeam] = updateTeamStats(changes["Teams"]["Stats"][homeTeam], changes, "Home Team");
  if(DEBUG) console.log(`Finished Processing ${homeTeam} Stats!`);

  let owners;
  if(DEBUG) console.log(`Loading Owners...`);
  try {
    owners = LeagueofBrothersFunctions.googleSheetsToObj(LeagueofBrothersFunctions.getGlobalVar("ownersID"));
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Updating Owners Stats!`);
  let awayOwner;
  for(let [name, owner] of Object.entries(owners)){
    if(name == -1)
      continue;
    if(DEBUG) console.log(`Confirming Ownership history for ${owner["name"]} for team ${oldAwayTeam}`);
    if(LeagueofBrothersFunctions.confirmOwnershipHistory(oldWeek, oldYear,owner["ownership history"],teams[oldAwayTeam]["Short Code"])){
      awayOwner = owner;
      break;
    }
  }
  if(DEBUG) console.log(`Loading Away Team Owner...`);
  try {
    changes["Owners"][awayOwner["name"]] = LeagueofBrothersFunctions.googleSheetsToObj(awayOwner["id"],0,true);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Updating ${awayOwner["name"]} Stats!`);
  changes["Owners"][awayOwner["name"]] = removeOwnerStats(changes["Owners"][awayOwner["name"]], oldBoxscore, "Away Team");
  if(DEBUG) console.log(`Finished Updating ${awayOwner["name"]} Stats!`);

  let oldAwayOwner = awayOwner;
  for(let [name, owner] of Object.entries(owners)){
    if(name == -1)
      continue;
    if(DEBUG) console.log(`Confirming Ownership history for ${owner["name"]} for team ${awayTeam}`);
    if(LeagueofBrothersFunctions.confirmOwnershipHistory(week, year,owner["ownership history"],teams[awayTeam]["Short Code"])){
      awayOwner = owner;
      break;
    }
  }

  if(oldAwayOwner != awayOwner){
    if(DEBUG) console.log(`Loading Away Team Owner...`);
    try {
      changes["Owners"][awayOwner["name"]] = LeagueofBrothersFunctions.googleSheetsToObj(awayOwner["id"],0,true);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
  }
  if(DEBUG) console.log(`Updating ${awayOwner["name"]} Stats!`);
  changes["Owners"][awayOwner["name"]] = updateOwnerStats(changes["Owners"][awayOwner["name"]], changes, "Away Team");
  if(DEBUG) console.log(`Finished Updating ${awayOwner["name"]} Stats!`);

  let homeOwner;
  for(let [name, owner] of Object.entries(owners)){
    if(name == -1)
      continue;
    if(DEBUG) console.log(`Confirming Ownership history for ${owner["name"]} for team ${oldHomeTeam}`);
    if(LeagueofBrothersFunctions.confirmOwnershipHistory(oldWeek, oldYear, owner["ownership history"],teams[oldHomeTeam]["Short Code"])){
      homeOwner = owner;
      break;
    }
  }

  if(!(homeOwner["name"] in changes["Owners"])){
    if(DEBUG) console.log(`Loading Home Team Owner...`);
    try {
      changes["Owners"][homeOwner["name"]] = LeagueofBrothersFunctions.googleSheetsToObj(homeOwner["id"],0,true);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
  }
  if(DEBUG) console.log(`Updating ${homeOwner["name"]} Stats!`);
  changes["Owners"][homeOwner["name"]] = removeOwnerStats(changes["Owners"][homeOwner["name"]], changes, "Home Team");
  if(DEBUG) console.log(`Finished Updating ${homeOwner["name"]} Stats!`);

  for(let [name, owner] of Object.entries(owners)){
    if(name == -1)
      continue;
    if(DEBUG) console.log(`Confirming Ownership history for ${owner["name"]} for team ${homeTeam}`);
    if(LeagueofBrothersFunctions.confirmOwnershipHistory(week, year, owner["ownership history"],teams[homeTeam]["Short Code"])){
      homeOwner = owner;
      break;
    }
  }

  if(!(homeOwner["name"] in changes["Owners"])){
    if(DEBUG) console.log(`Loading Home Team Owner...`);
    try {
      changes["Owners"][homeOwner["name"]] = LeagueofBrothersFunctions.googleSheetsToObj(homeOwner["id"],0,true);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
  }
  if(DEBUG) console.log(`Updating ${homeOwner["name"]} Stats!`);
  changes["Owners"][homeOwner["name"]] = updateOwnerStats(changes["Owners"][homeOwner["name"]], changes, "Home Team");
  if(DEBUG) console.log(`Finished Updating ${homeOwner["name"]} Stats!`);

  let hfa = seasons[year]["HFA"];
  let awayScore = 0;
  let homeScore = 0;
  for(let key of keys){
    let playerName = oldBoxscore["Entries"][key]["Player Name"];
    if(!(playerName in changes["Players"]["Scores"])){
      try{
        if(DEBUG) console.log(`Loading ${key}: ${playerName}...`);
        changes["Players"]["Scores"][playerName] = LeagueofBrothersFunctions.googleSheetsToObj(players[playerName]["ID"]);
      } catch (error) {
        if(DEBUG ) console.log(error.message);
        return false;
      }
      try{
        if(DEBUG) console.log(`Loading ${key}: ${playerName} Stats...`);
        changes["Players"]["Stats"][playerName] = LeagueofBrothersFunctions.googleSheetsToObj(players[playerName]["ID"],players[playerName]["Stats GID"],true);
      } catch (error) {
        if(DEBUG ) console.log(error.message);
        return false;
      }
    }
    if(DEBUG) console.log(`Updating ${key}: ${playerName} Scores...`);
    changes["Players"]["Scores"][playerName] = addPlayerScores(changes["Players"]["Scores"][playerName], oldBoxscore, changes["Scores"], changes["Seasons"]["Scores"][oldYear], key);
    if(DEBUG) console.log(`Updating ${key}: ${playerName} Stats...`);
    changes["Players"]["Stats"][playerName] = removePlayerStats(changes["Players"]["Stats"][playerName], oldBoxscore, changes["Scores"], key, boxscoresEntries);
    changedPlayers = changedPlayers.filter(item => item !== playerName);

    if(!(playerName in changes["Players"]["Scores"])){
      try{
        if(DEBUG) console.log(`Loading ${key}: ${playerName}...`);
        changes["Players"]["Scores"][playerName] = LeagueofBrothersFunctions.googleSheetsToObj(players[playerName]["ID"]);
      } catch (error) {
        if(DEBUG ) console.log(error.message);
        return false;
      }
      try{
        if(DEBUG) console.log(`Loading ${key}: ${playerName} Stats...`);
        changes["Players"]["Stats"][playerName] = LeagueofBrothersFunctions.googleSheetsToObj(players[playerName]["ID"],players[playerName]["Stats GID"],true);
      } catch (error) {
        if(DEBUG ) console.log(error.message);
        return false;
      }
    }
    if(DEBUG) console.log(`Updating ${key}: ${playerName} Scores...`);
    changes["Players"]["Scores"][playerName] = addPlayerScores(changes["Players"]["Scores"][playerName], changes, changes["Scores"], changes["Seasons"]["Scores"][year], key);
    if(DEBUG) console.log(`Updating ${key}: ${playerName} Stats...`);
    changes["Players"]["Stats"][playerName] = updatePlayerStats(changes["Players"]["Stats"][playerName], changes, changes["Scores"], key);
    changedPlayers = changedPlayers.filter(item => item !== playerName);

    let points = !isNaN(parseInt(changes["Entries"][key]["Points"])) ? parseInt(changes["Entries"][key]["Points"]) : 0;
    let slotid = changes["Entries"][key]["ID"];
    if(key.indexOf("away") > -1){
      awayScore += points;
    } else {
      homeScore += points;
    }
    if(DEBUG) console.log(`Updating Boxscore Entry ID ${bsid}...`);
    boxscoresEntries[slotid] = changes["Entries"][key];
  }
  if(DEBUG) console.log(`Finished Processing Player Scores. ${changedPlayers.length} total updated records!`);

  //set away and home scores
  if(DEBUG) console.log("Setting Away Score...");
  changes = 
    setBoxscoreObj(
      changes,
      "Away Team Score",
      awayScore
    );
  if(DEBUG) console.log("Setting Home Score...");
  changes = 
    setBoxscoreObj(
      changes,
      "Home Team Score",
      homeScore + hfa
    );

  let gameid = changes["Finals"]["ID"];
  if(DEBUG) console.log(`Updating Boxscore ID ${gameid}...`);
  boxscoresFinals[gameid] = changes["Finals"];

  if(DEBUG) console.log(boxscoresFinals[gameid]);
  
  if(DEBUG) console.log("Saving data to Google Sheets...");
  console.log("Attempting to save Boxscore Entries data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(boxscoresEntries, false, true, false));
    console.log("Success saving Boxscore Entries data to Google Sheets!");
  console.log("Attempting to save Boxscore Finals data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(boxscoresFinals, false, true, false));
    console.log("Success saving Box Score Finals data to Google Sheets!");
  console.log("Attempting to save All time Scores data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(changes["Scores"], false, true));
    console.log("Success saving All Time Scores data to Google Sheets!");
  for(let [season,seasonScores] of Object.entries(changes["Seasons"]["Scores"])){
    console.log(`Attempting to save ${season} Season Scores data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(seasonScores, false, true));
      console.log(`Success saving ${season} Season Scores data to Google Sheets!`);
  }
  for(let [season,seasonStats] of Object.entries(changes["Seasons"]["Standings"])){
    console.log(`Attempting to save ${season} Season Stats data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(seasonStats, true));
      console.log(`Success saving ${season} Season Stats data to Google Sheets!`);
  }
  for(let [team, teamScores] of Object.entries(changes["Teams"]["Scores"])){
    console.log(`Attempting to save ${team} Team Scores data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(teamScores, false, true));
      console.log("Success saving ${team} Team Scores data to Google Sheets!");
  }
  for(let [team, teamStats] of Object.entries(changes["Teams"]["Stats"])){
    console.log(`Attempting to save ${team} Team Stats data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(teamStats, true));
      console.log("Success saving ${team} Team Stats data to Google Sheets!");
  }
  for(let [owner, ownerStats] of Object.entries(changes["Owners"])){
    console.log(`Attempting to save ${owner} Stats data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(ownerStats, true));
      console.log(`Success saving ${owner} Stats data to Google Sheets!`);
  }
  for(let [player,playerScores] of Object.entries(changes["Players"]["Scores"])){
    console.log(`Attempting to save ${player} Player Score data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(playerScores, false, true));
      console.log(`Success saving ${player} Player Score data to Google Sheets!`);
    console.log(`Attempting to save ${player} Player Stat data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(changes["Players"]["Stats"][player], true));
      console.log(`Success saving ${player} Player Stat data to Google Sheets!`);
  } 

  if(DEBUG) console.log("Marking extra player data for update...");
  for(let player of changedPlayers){
    let playerName = player;
    players[playerName]["Ranked"] = 1;
  }

  if(LeagueofBrothersFunctions.objToGoogleSheets(players))
    console.log(`Marked players for rank updates!`);

  if(DEBUG) console.log("Saved all data to Google Sheets! Ending Execution!");
  
  return true;
}
/**
 * processes specified form response to add boxscore and related functions
 *
 * @param {object} google forms response object
 * @return {boolean} returns true if successful or false otherwise
 */
function addPlayoffBoxscore(form) {
  let attempts = 0;
  //wait for vars to load
  while (!seasons || !teams || !players){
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
  //init boxscore Obj
  if(DEBUG) console.log("Initializing Box Score Object...");
  let boxscore =  initPlayoffBoxscoreObj();

  //init vars
  let points;
  let type;
  let year;
  let playerName;
  let pos;
  let awayScore = 0;
  let homeScore = 0;
  let hfa = 0;


  if(DEBUG) console.log("Processing form responses...");
  answers = form.response.getItemResponses(); //get responses
  for(i = 0; i < answers.length; i++){ //loop through responses
    //load responses into vars
    let question = answers[i].getItem().getTitle();
    if(DEBUG) console.log(`Processing Question: ${question}`);
    switch(question){ //Do the following for each question
      case "Playoff Matchup":
        type = parseInt(answers[i].getResponse());
        boxscore =
        setPlayoffBoxscoreObj(
          boxscore,
          "Type",
          type 
        );
        break;
      case "Year":
        year = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "Year",
          year 
        );
        break;
      case "Away Team":
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "Away Team",
          answers[i].getResponse()
        );
        break;
      case "Away Seed":
        awaySeed = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "Away Seed",
          awaySeed
        );
        break;
      case "Away QB":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayqb Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `awayqb Player Position`,
          pos
        );
        break;
      case "Away RB":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayrb Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `awayrb Player Position`,
          pos
        );
        break;
      case "Away WR1":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awaywr1 Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `awaywr1 Player Position`,
          pos
        );
        break;
      case "Away WR2":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awaywr2 Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `awaywr2 Player Position`,
          pos
        );
        break;
      case "Away TE":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayte Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `awayte Player Position`,
          pos
        );
        break;
      case "Away FLEX1":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayflex1 Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `awayflex1 Player Position`,
          pos
        );
        break;
      case "Away FLEX2":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayflex2 Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `awayflex2 Player Position`,
          pos
        );
        break;
      case "Away DST":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awaydst Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `awaydst Player Position`,
          pos
        );
        break;
      case "Away K":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayk Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `awayk Player Position`,
          pos
        );
        break;
      case "Away QB Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayqb Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away RB Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayrb Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away WR1 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awaywr1 Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away WR2 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awaywr2 Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away TE Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayte Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away FLEX1 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayflex1 Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away FLEX2 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayflex2 Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away DST Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awaydst Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Away K Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "awayk Points",
          points
        );
        awayScore = awayScore + points;
        break;
      case "Home Team":
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "Home Team",
          answers[i].getResponse()
        );
        break;
      case "Home Seed":
        homeSeed = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "Home Seed",
          homeSeed
        );
        break;
      case "Home QB":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homeqb Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `homeqb Player Position`,
          pos
        );
        break;
      case "Home RB":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homerb Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `homerb Player Position`,
          pos
        );
        break;
      case "Home WR1":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homewr1 Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `homewr1 Player Position`,
          pos
        );
        break;
      case "Home WR2":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homewr2 Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `homewr2 Player Position`,
          pos
        );
        break;
      case "Home TE":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homete Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `homete Player Position`,
          pos
        );
        break;
      case "Home FLEX1":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homeflex1 Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `homeflex1 Player Position`,
          pos
        );
        break;
      case "Home FLEX2":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homeflex2 Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `homeflex2 Player Position`,
          pos
        );
        break;
      case "Home DST":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homedst Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `homedst Player Position`,
          pos
        );
        break;
      case "Home K":
        playerName = answers[i].getResponse();
        pos = players[playerName]["Position"];
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homek Player Name",
          playerName
        );
        boxscore = setPlayoffBoxscoreObj(
          boxscore,
          `homek Player Position`,
          pos
        );
        break;
      case "Home QB Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homeqb Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home RB Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homerb Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home WR1 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homewr1 Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home WR2 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homewr2 Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home TE Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homete Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home FLEX1 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homeflex1 Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home FLEX2 Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homeflex2 Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home DST Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homedst Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Home K Score":
        points = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "homek Points",
          points
        );
        homeScore = homeScore + points;
        break;
      case "Playoff Home Field Advantage":
        hfa = parseInt(answers[i].getResponse());
        boxscore = 
        setPlayoffBoxscoreObj(
          boxscore,
          "HFA",
          hfa
        );
        break;
      default: break;
    }
  }
  
  let keys = Object.keys(boxscore["Entries"]);
  
  //set away and home scores
  if(DEBUG) console.log("Setting Away Score...");
  boxscore = 
          setPlayoffBoxscoreObj(
            boxscore,
            "Away Team Score",
            awayScore
          );
  if(DEBUG) console.log("Setting Home Score...");
  boxscore = 
          setPlayoffBoxscoreObj(
            boxscore,
            "Home Team Score",
            homeScore + hfa
          );
  
  //loading existing boxscores
  let boxscores,boxscoresFinals;
  try {
    if(DEBUG) console.log("Loading Existing Boxscores....");
    let id = LeagueofBrothersFunctions.getGlobalVar("playoffBoxscoreID");
    let gid = LeagueofBrothersFunctions.getGlobalVar("playoffBoxscoreFinalsGID");
    boxscores = LeagueofBrothersFunctions.googleSheetsToObj(id, 0, false, true, 9);
    boxscoresFinals = LeagueofBrothersFunctions.googleSheetsToObj(id, gid);
  } catch (error){
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log("Getting ID Number from latest boxscore");
  let idkeys = Object.keys(boxscoresFinals);
  let id = Math.max(...idkeys.map(Number));
  if(DEBUG) console.log(`Last item in log is ID:${id}`);
  let bskeys = Object.keys(boxscores);
  let bsids = bskeys.filter(function(item) { return item != -1; });
  bsids = bsids.map(function(item) { return parseInt(item.split('bs')[1]); });
  let bsid = Math.max(...bsids); 
  if(DEBUG) console.log(`Last item in log is BSID:${bsid}`);
  id++;
  //insert id into boxscore obj
  boxscore = setPlayoffBoxscoreObj(
    boxscore,
    `ID`,
    id
  );

  for( let key of keys){ //loop through keys
    bsid++;
    if(DEBUG) console.log(`slot: ${key}, Game ID: ${id}, ID: bs${bsid}`);
    boxscore = setPlayoffBoxscoreObj(
            boxscore,
            `${key} ID`,
            `bs${bsid}`
    );
  }
  if(DEBUG) console.log("Appending current box score final to the rest...");
  boxscores = { ...boxscores, ...LeagueofBrothersFunctions.objKeySwap(boxscore["Entries"],'ID')};
  boxscoresFinals[id] = boxscore["Finals"];

  let scores;
  try {
    if(DEBUG) console.log("Loading Playoff Scores....");
    scores = LeagueofBrothersFunctions.googleSheetsToObj(playersIndexID,playersScoringPlayoffsGID,false,true,1);
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log(`Processing Scores. Adding year ${year} if necessary...`);
  scores = addHeader(scores, year);
  //make a distinct copy for later comparison
  let oldScores = JSON.parse(JSON.stringify(scores));
  scores = addAllTimeScores(scores, boxscore);
  let changedPlayers = LeagueofBrothersFunctions.compareObjects(scores, oldScores);
  if(DEBUG) console.log(`Finished Processing Playoff Scores. ${changedPlayers.length} total updated records!`);

    /* === If this is the Championship (Type = 1), combine each champ team's semifinal into one box and write to Championship Scoring === */
  try {
    if (parseInt(type) === 1) {
      if (DEBUG) console.log("Championship detected: building combined semifinal box for Championship Scoring.");

      // The two championship teams from THIS boxscore we just built
      const teamA = boxscore["Finals"]["Away Team"]; // arbitrarily map to "away"
      const teamB = boxscore["Finals"]["Home Team"]; // arbitrarily map to "home"

      // Find each team's semifinal game (Type = 2) in the same year
      const semiCandidates = Object.values(boxscoresFinals)
        .filter((g, idx) => idx !== -1 && g && parseInt(g["Year"]) === year && parseInt(g["Type"]) === 2);

      const semiA = semiCandidates.find(g => g["Away Team"] === teamA || g["Home Team"] === teamA);
      const semiB = semiCandidates.find(g => g["Away Team"] === teamB || g["Home Team"] === teamB);

      if (!semiA || !semiA["ID"] || !semiB || !semiB["ID"]) {
        if (DEBUG) console.log("Semifinal(s) not found for one or both championship teams; skipping Championship Scoring write.");
      } else {
        // Build a synthetic Championship box from semifinal entries
        const champBox = initPlayoffBoxscoreObj(); // blank boilerplate

        // Finals/meta
        setPlayoffBoxscoreObj(champBox, "Year", year);
        setPlayoffBoxscoreObj(champBox, "Type", 3); // tag as championship rollup
        setPlayoffBoxscoreObj(champBox, "Away Team", teamA);
        setPlayoffBoxscoreObj(champBox, "Home Team", teamB);
        // If you track seeds at champ level and want to carry over, you can set them here; otherwise omit.
        setPlayoffBoxscoreObj(champBox, "Away Seed", 0);
        setPlayoffBoxscoreObj(champBox, "Home Seed", 0);
        setPlayoffBoxscoreObj(champBox, "HFA", 0);

        // Helper: copy all nine starters from a team's semifinal into champBox under targetPrefix ("away" or "home")
        const copyTeamFromSemi = (semiId, teamName, targetPrefix) => {
          const sbox = initPlayoffBoxscoreObj(semiId, boxscores, boxscoresFinals);
          const slots = ["qb","rb","wr1","wr2","te","flex1","flex2","dst","k"];

          for (const slotKey of Object.keys(sbox["Entries"])) {
            const entry = sbox["Entries"][slotKey];
            const isAwaySlot = slotKey.startsWith("away");
            const isHomeSlot = slotKey.startsWith("home");
            if (!isAwaySlot && !isHomeSlot) continue;

            // Which team does this entry belong to in the semifinal?
            const entryTeam = isAwaySlot ? entry["Away Team"] : entry["Home Team"];
            if (entryTeam !== teamName) continue;

            // Map "awayqb" -> "qb", "homewr1" -> "wr1", etc.
            const suffix = slotKey.replace(/^away|^home/, "");
            if (!slots.includes(suffix)) continue;

            setPlayoffBoxscoreObj(champBox, `${targetPrefix}${suffix} Player Name`, entry["Player Name"]);
            setPlayoffBoxscoreObj(champBox, `${targetPrefix}${suffix} Player Position`, entry["Player Position"]);
            setPlayoffBoxscoreObj(champBox, `${targetPrefix}${suffix} Points`, parseInt(entry["Points"]) || 0);
          }
        };

        // Team A (champ away) goes to "away", Team B (champ home) goes to "home" — arbitrary formatting only
        copyTeamFromSemi(semiA["ID"], teamA, "away");
        copyTeamFromSemi(semiB["ID"], teamB, "home");

        // Totals
        const pos = ["qb","rb","wr1","wr2","te","flex1","flex2","dst","k"];
        const awayTotal = pos.reduce((sum, p) => sum + (parseInt(champBox["Entries"][`away${p}`]["Points"]) || 0), 0);
        const homeTotal = pos.reduce((sum, p) => sum + (parseInt(champBox["Entries"][`home${p}`]["Points"]) || 0), 0);
        setPlayoffBoxscoreObj(champBox, "Away Team Score", awayTotal);
        setPlayoffBoxscoreObj(champBox, "Home Team Score", homeTotal);

        // Write to Championship Scoring sheet
        let champScores = LeagueofBrothersFunctions.googleSheetsToObj(
          playersIndexID,
          playersScoringChampionshipGID,
          false,
          true,
          1
        );
        champScores = addHeader(champScores, year);
        champScores = addAllTimeScores(champScores, champBox);
      }
    } else {
      if (DEBUG) console.log(`Not a championship game (Type=${type}); skipping Championship Scoring write.`);
    }
  } catch (e) {
    if (DEBUG) console.log(`Error while writing Championship Scoring: ${e.message}`);
  }


    
  if(DEBUG) console.log("Saving data to Google Sheets...");
  console.log("Attempting to save Boxscore Entries data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(boxscores, false, true, false));
    console.log("Success saving Boxscore Entries data to Google Sheets!");
  console.log("Attempting to save Boxscore Finals data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(boxscoresFinals, false, true, false));
    console.log("Success saving Box Score Finals data to Google Sheets!");
  console.log("Attempting to save Playoff data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(scores, false, true));
    console.log("Success saving Playoff Scores data to Google Sheets!");
  console.log("Attempting to save Championship Scores data to Google Sheets...");
  if(champscores){
    if(LeagueofBrothersFunctions.objToGoogleSheets(champScores, false, true));
      console.log("Success saving Championship Scores data to Google Sheets!");
  }
  
  if(DEBUG) console.log("Marking extra player data for update...");
  for(let player of changedPlayers){
    let playerName = player;
    players[playerName]["Ranked"] = 1;
  }

  if(LeagueofBrothersFunctions.objToGoogleSheets(players))
    console.log(`Marked players for rank updates!`);    
  
  if(DEBUG) console.log("Saved all data to Google Sheets! Ending Execution!");
  
  return true;
}
/**
 * updates player ranks for players not involved in game
 *
 * @return {null} returns null
 */
function updatePlayerRanks(){
  let changedPlayers = new Array();
  if(DEBUG) console.log("Loading Players left to rank...");
  for(let [index,player] of Object.entries(players)){
    if(index == -1)
      continue;
    if(player["Ranked"])
      changedPlayers.push(player["Name"]);
  }
  if(DEBUG) console.log("Players loaded, updating ranks...");
  for(player of changedPlayers){
    let playerName = player;
    let playerScores,playerStats;
    try{
      if(DEBUG) console.log(`Loading ${playerName}...`);
      playerScores = LeagueofBrothersFunctions.googleSheetsToObj(players[playerName]["ID"]);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
    if(DEBUG) console.log(`Updating  ${playerName} Scores...`);
    playerScores = addExtraPlayerScores(playerName, boxscore["Finals"]["Year"], playerScores, scores, seasonScores);
    try{
      if(DEBUG) console.log(`Loading ${playerName} Stats...`);
      playerStats = LeagueofBrothersFunctions.googleSheetsToObj(players[playerName]["ID"],players[playerName]["Stats GID"],true);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
    if(DEBUG) console.log(`Updating ${playerName} Stats...`);
    playerStats = updateExtraPlayerStats(playerStats, scores);
    console.log(`Attempting to save ${player.name} Player Score data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(playerScores, false, true));
      console.log("Success saving ${playerName} Player Score data to Google Sheets!");
    console.log(`Attempting to save ${player.name} Player Stat data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(playerStats, true));
      console.log("Success saving ${playerName} Player Stat data to Google Sheets!");
  }
  if(DEBUG) console.log("Saved all data to Google Sheets! Ending Execution!");
}
/**
 * inits boxscore object 
 * @param {number} id
 * @param {object} boxscoresEntries
 * @param {object} boxscoresFinals
 * @return {object} returns blank object
 */
function initBoxscoreObj(id = 0, boxscoresEntries = {}, boxscoresFinals = {}){
  if(id){
    let boxscore = { "Entries": {},"Finals":{} };
    if(DEBUG) console.log(`ID/BSID specified, loading specified boxscore...`);
    if(id.indexOf('bs') > -1){
      if(DEBUG) console.log(`BSID specified, finding Game ID...`);
      for(let [index,line] of Object.entries(boxscoresEntries)){
        if(index == id){
          id = line["Game ID"];
          break;
        }
      }
    }
    if(DEBUG) console.log(`Loading Boxscore Entries... Game ID is ${id}`);
    for(let [index,line] of Object.entries(boxscoresEntries)){
      if(index == -1){
        continue;
      }
      if(line["Game ID"] == id){
        if(DEBUG) console.log(`BSID is ${line["ID"]}...`);
        let pos = line["Position"];
        boxscore["Entries"][pos] = {
          "Game ID" : line["Game ID"],
          "Week" : line["Week"],
          "Year" : line["Year"],
          "Away Team" : line["Away Team"],
          "Home Team" : line["Home Team"],
          "Position" : pos,
          "Player Name" : line["Player Name"],
          "Points" : line["Points"],
          "Player Position" : line["Player Position"],
          "ID" : line["ID"]
        };
      }
    }
    if(DEBUG) console.log(`Loading Boxscore Finals...`);
    for(let [index,line] of Object.entries(boxscoresFinals)){
      if(index == -1){
        continue;
      }
      if(line["ID"] == id){
        if(DEBUG) console.log(`ID is ${line["ID"]}...`);
        boxscore["Finals"] = {
          "ID" : line["ID"],
          "Week" : line["Week"],
          "Year" : line["Year"],
          "Away Team" : line["Away Team"],
          "Home Team" : line["Home Team"],
          "Away Team Score" : line["Away Team Score"],
          "Home Team Score" : line["Home Team Score"]
        };
      break;
      }
    }
    return boxscore;
  } else {
    return {
      "Entries" : {
         "awayqb" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayqb",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awayrb" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayrb",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awaywr1" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awaywr1",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awaywr2" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awaywr2",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awayte" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayte",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awayflex1" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayflex1",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awayflex2" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayflex2",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
        "awaydst" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awaydst",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
        "awayk" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayk",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homeqb" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homeqb",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homerb" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homerb",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homewr1" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homewr1",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homewr2" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homewr2",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homete" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homete",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homeflex1" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homeflex1",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homeflex2" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homeflex2",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
        "homedst" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homedst",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
        "homek" : {
           "Game ID" : 0,
           "Week" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homek",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         }
      },
      "Finals" : {
        "ID" : 0,
        "Week" : 0,
        "Year" : 0,
        "Away Team" : "",
        "Home Team" : "",
        "Away Team Score" : 0,
        "Home Team Score" : 0
      }
    };
  }
}
/**
 * inits playoff boxscore object 
 * @param {number} id
 * @param {object} boxscoresEntries
 * @param {object} boxscoresFinals
 * @return {object} returns blank object
 */
function initPlayoffBoxscoreObj(id = 0, boxscoresEntries = {}, boxscoresFinals = {}){
  if(id){
    let boxscore = { "Entries": {},"Finals":{} };
    if(DEBUG) console.log(`ID/BSID specified, loading specified boxscore...`);
    if(id.indexOf('bs') > -1){
      if(DEBUG) console.log(`BSID specified, finding Game ID...`);
      for(let [index,line] of Object.entries(boxscoresEntries)){
        if(index == id){
          id = line["Game ID"];
          break;
        }
      }
    }
    if(DEBUG) console.log(`Loading Boxscore Entries... Game ID is ${id}`);
    for(let [index,line] of Object.entries(boxscoresEntries)){
      if(index == -1){
        continue;
      }
      if(line["Game ID"] == id){
        if(DEBUG) console.log(`BSID is ${line["ID"]}...`);
        let pos = line["Position"];
        boxscore["Entries"][pos] = {
          "Game ID" : line["Game ID"],
          "Type" : line["Type"],
          "Year" : line["Year"],
          "Away Team" : line["Away Team"],
          "Home Team" : line["Home Team"],
          "Position" : pos,
          "Player Name" : line["Player Name"],
          "Points" : line["Points"],
          "Player Position" : line["Player Position"],
          "ID" : line["ID"]
        };
      }
    }
    if(DEBUG) console.log(`Loading Boxscore Finals...`);
    for(let [index,line] of Object.entries(boxscoresFinals)){
      if(index == -1){
        continue;
      }
      if(line["ID"] == id){
        if(DEBUG) console.log(`ID is ${line["ID"]}...`);
        boxscore["Finals"] = {
          "ID" : line["ID"],
          "Type" : line["Type"],
          "Year" : line["Year"],
          "Away Team" : line["Away Team"],
          "Away Seed" : line["Away Seed"],
          "Home Team" : line["Home Team"],
          "Home Seed" : line["Home Seed"],
          "Away Team Score" : line["Away Team Score"],
          "Home Team Score" : line["Home Team Score"],
          "HFA" : line["HFA"]
        };
      break;
      }
    }
    return boxscore;
  } else {
    return {
      "Entries" : {
         "awayqb" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayqb",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awayrb" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayrb",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awaywr1" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awaywr1",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awaywr2" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awaywr2",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awayte" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayte",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awayflex1" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayflex1",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "awayflex2" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayflex2",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
        "awaydst" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awaydst",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
        "awayk" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "awayk",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homeqb" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homeqb",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homerb" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homerb",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homewr1" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homewr1",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homewr2" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homewr2",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homete" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homete",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homeflex1" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homeflex1",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
         "homeflex2" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homeflex2",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
        "homedst" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homedst",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         },
        "homek" : {
           "Game ID" : 0,
           "Type" : 0,
           "Year" : 0,
           "Away Team" : "",
           "Home Team" : "",
           "Position" : "homek",
           "Player Name" : "",
           "Points" : 0,
           "Player Position" : "",
           "ID" : 0
         }
      },
      "Finals" : {
        "ID" : 0,
        "Type" : 0,
        "Year" : 0,
        "Away Team" : "",
        "Away Seed" : 0,
        "Home Team" : "",
        "Home Seed" : 0,
        "Away Team Score" : 0,
        "Home Team Score" : 0,
        "HFA" : 0
      }
    };
  }
}

/**
 * sets property of specied boxscore object 
 *
 * @param {object} boxscore object you want to modify
 * @param {string} property you want to modify
 * @param {number/string} value to set property to
 * @return {boolean} returns modified object
 */
function setBoxscoreObj(obj, property, value){
  if(DEBUG) console.log(`@param obj: $obj, property: ${property}, value: ${value}`);
  switch(property){
    case "Week":
      obj["Entries"]["awayqb"]["Week"] = value;
      obj["Entries"]["awayrb"]["Week"] = value;
      obj["Entries"]["awaywr1"]["Week"] = value;
      obj["Entries"]["awaywr2"]["Week"] = value;
      obj["Entries"]["awayte"]["Week"] = value;
      obj["Entries"]["awayflex1"]["Week"] = value;
      obj["Entries"]["awayflex2"]["Week"] = value;
      obj["Entries"]["awaydst"]["Week"] = value;
      obj["Entries"]["awayk"]["Week"] = value;
      obj["Entries"]["homeqb"]["Week"] = value;
      obj["Entries"]["homerb"]["Week"] = value;
      obj["Entries"]["homewr1"]["Week"] = value;
      obj["Entries"]["homewr2"]["Week"] = value;
      obj["Entries"]["homete"]["Week"] = value;
      obj["Entries"]["homeflex1"]["Week"] = value;
      obj["Entries"]["homeflex2"]["Week"] = value;
      obj["Entries"]["homedst"]["Week"] = value;
      obj["Entries"]["homek"]["Week"] = value;
      obj["Finals"]["Week"] = value;
      return obj;
      break;
    case "Year":
      value = value < 2011 ? 2011 : value; //year sanity check
      obj["Entries"]["awayqb"]["Year"] = value;
      obj["Entries"]["awayrb"]["Year"] = value;
      obj["Entries"]["awaywr1"]["Year"] = value;
      obj["Entries"]["awaywr2"]["Year"] = value;
      obj["Entries"]["awayte"]["Year"] = value;
      obj["Entries"]["awayflex1"]["Year"] = value;
      obj["Entries"]["awayflex2"]["Year"] = value;
      obj["Entries"]["awaydst"]["Year"] = value;
      obj["Entries"]["awayk"]["Year"] = value;
      obj["Entries"]["homeqb"]["Year"] = value;
      obj["Entries"]["homerb"]["Year"] = value;
      obj["Entries"]["homewr1"]["Year"] = value;
      obj["Entries"]["homewr2"]["Year"] = value;
      obj["Entries"]["homete"]["Year"] = value;
      obj["Entries"]["homeflex1"]["Year"] = value;
      obj["Entries"]["homeflex2"]["Year"] = value;
      obj["Entries"]["homedst"]["Year"] = value;
      obj["Entries"]["homek"]["Year"] = value;
      obj["Finals"]["Year"] = value;
      return obj;
      break;
    case "Away Team":
      obj["Entries"]["awayqb"]["Away Team"] = value;
      obj["Entries"]["awayrb"]["Away Team"] = value;
      obj["Entries"]["awaywr1"]["Away Team"] = value;
      obj["Entries"]["awaywr2"]["Away Team"] = value;
      obj["Entries"]["awayte"]["Away Team"] = value;
      obj["Entries"]["awayflex1"]["Away Team"] = value;
      obj["Entries"]["awayflex2"]["Away Team"] = value;
      obj["Entries"]["awaydst"]["Away Team"] = value;
      obj["Entries"]["awayk"]["Away Team"] = value;
      obj["Entries"]["homeqb"]["Away Team"] = value;
      obj["Entries"]["homerb"]["Away Team"] = value;
      obj["Entries"]["homewr1"]["Away Team"] = value;
      obj["Entries"]["homewr2"]["Away Team"] = value;
      obj["Entries"]["homete"]["Away Team"] = value;
      obj["Entries"]["homeflex1"]["Away Team"] = value;
      obj["Entries"]["homeflex2"]["Away Team"] = value;
      obj["Entries"]["homedst"]["Away Team"] = value;
      obj["Entries"]["homek"]["Away Team"] = value;
      obj["Finals"]["Away Team"] = value;
      return obj;
      break;
    case "Home Team":
      obj["Entries"]["awayqb"]["Home Team"] = value;
      obj["Entries"]["awayrb"]["Home Team"] = value;
      obj["Entries"]["awaywr1"]["Home Team"] = value;
      obj["Entries"]["awaywr2"]["Home Team"] = value;
      obj["Entries"]["awayte"]["Home Team"] = value;
      obj["Entries"]["awayflex1"]["Home Team"] = value;
      obj["Entries"]["awayflex2"]["Home Team"] = value;
      obj["Entries"]["awaydst"]["Home Team"] = value;
      obj["Entries"]["awayk"]["Home Team"] = value;
      obj["Entries"]["homeqb"]["Home Team"] = value;
      obj["Entries"]["homerb"]["Home Team"] = value;
      obj["Entries"]["homewr1"]["Home Team"] = value;
      obj["Entries"]["homewr2"]["Home Team"] = value;
      obj["Entries"]["homete"]["Home Team"] = value;
      obj["Entries"]["homeflex1"]["Home Team"] = value;
      obj["Entries"]["homeflex2"]["Home Team"] = value;
      obj["Entries"]["homedst"]["Home Team"] = value;
      obj["Entries"]["homek"]["Home Team"] = value;
      obj["Finals"]["Home Team"] = value;
      return obj;
      break;
    case "ID":
      obj["Entries"]["awayqb"]["Game ID"] = value;
      obj["Entries"]["awayrb"]["Game ID"] = value;
      obj["Entries"]["awaywr1"]["Game ID"] = value;
      obj["Entries"]["awaywr2"]["Game ID"] = value;
      obj["Entries"]["awayte"]["Game ID"] = value;
      obj["Entries"]["awayflex1"]["Game ID"] = value;
      obj["Entries"]["awayflex2"]["Game ID"] = value;
      obj["Entries"]["awaydst"]["Game ID"] = value;
      obj["Entries"]["awayk"]["Game ID"] = value;
      obj["Entries"]["homeqb"]["Game ID"] = value;
      obj["Entries"]["homerb"]["Game ID"] = value;
      obj["Entries"]["homewr1"]["Game ID"] = value;
      obj["Entries"]["homewr2"]["Game ID"] = value;
      obj["Entries"]["homete"]["Game ID"] = value;
      obj["Entries"]["homeflex1"]["Game ID"] = value;
      obj["Entries"]["homeflex2"]["Game ID"] = value;
      obj["Entries"]["homedst"]["Game ID"] = value;
      obj["Entries"]["homek"]["Game ID"] = value;
      obj["Finals"]["ID"] = value;
      return obj;
      break;
    case "Away Team Score":
      obj["Finals"]["Away Team Score"] = value;
      return obj;
      break;
    case "Home Team Score":
      obj["Finals"]["Home Team Score"] = value;
      return obj;
      break;
    case "awayqb Player Name":
      obj["Entries"]["awayqb"]["Player Name"] = value;
      return obj;
      break;
    case "awayqb Points":
      obj["Entries"]["awayqb"]["Points"] = value;
      return obj;
      break;
    case "awayqb Player Position":
      obj["Entries"]["awayqb"]["Player Position"] = value;
      return obj;
      break;
    case "awayqb ID":
      obj["Entries"]["awayqb"]["ID"] = value;
      return obj;
      break;
    case "awayrb Player Name":
      obj["Entries"]["awayrb"]["Player Name"] = value;
      return obj;
      break;
    case "awayrb Points":
      obj["Entries"]["awayrb"]["Points"] = value;
      return obj;
      break;
    case "awayrb Player Position":
      obj["Entries"]["awayrb"]["Player Position"] = value;
      return obj;
      break;
    case "awayrb ID":
      obj["Entries"]["awayrb"]["ID"] = value;
      return obj;
      break;
    case "awaywr1 Player Name":
      obj["Entries"]["awaywr1"]["Player Name"] = value;
      return obj;
      break;
    case "awaywr1 Points":
      obj["Entries"]["awaywr1"]["Points"] = value;
      return obj;
      break;
    case "awaywr1 Player Position":
      obj["Entries"]["awaywr1"]["Player Position"] = value;
      return obj;
      break;
      case "awaywr1 ID":
      obj["Entries"]["awaywr1"]["ID"] = value;
      return obj;
      break;
    case "awaywr2 Player Name":
      obj["Entries"]["awaywr2"]["Player Name"] = value;
      return obj;
      break;
    case "awaywr2 Points":
      obj["Entries"]["awaywr2"]["Points"] = value;
      return obj;
      break;
    case "awaywr2 Player Position":
      obj["Entries"]["awaywr2"]["Player Position"] = value;
      return obj;
      break;
    case "awaywr2 ID":
      obj["Entries"]["awaywr2"]["ID"] = value;
      return obj;
      break;
    case "awayte Player Name":
      obj["Entries"]["awayte"]["Player Name"] = value;
      return obj;
      break;
    case "awayte Points":
      obj["Entries"]["awayte"]["Points"] = value;
      return obj;
      break;
    case "awayte Player Position":
      obj["Entries"]["awayte"]["Player Position"] = value;
      return obj;
      break;
    case "awayte ID":
      obj["Entries"]["awayte"]["ID"] = value;
      return obj;
      break;
    case "awayflex1 Player Name":
      obj["Entries"]["awayflex1"]["Player Name"] = value;
      return obj;
      break;
    case "awayflex1 Points":
      obj["Entries"]["awayflex1"]["Points"] = value;
      return obj;
      break;
    case "awayflex1 Player Position":
      obj["Entries"]["awayflex1"]["Player Position"] = value;
      return obj;
      break;
    case "awayflex1 ID":
      obj["Entries"]["awayflex1"]["ID"] = value;
      return obj;
      break;
    case "awayflex2 Player Name":
      obj["Entries"]["awayflex2"]["Player Name"] = value;
      return obj;
      break;
    case "awayflex2 Points":
      obj["Entries"]["awayflex2"]["Points"] = value;
      return obj;
      break;
    case "awayflex2 Player Position":
      obj["Entries"]["awayflex2"]["Player Position"] = value;
      return obj;
      break;
    case "awayflex2 ID":
      obj["Entries"]["awayflex2"]["ID"] = value;
      return obj;
      break;
    case "awaydst Player Name":
      obj["Entries"]["awaydst"]["Player Name"] = value;
      return obj;
      break;
    case "awaydst Points":
      obj["Entries"]["awaydst"]["Points"] = value;
      return obj;
      break;
    case "awaydst Player Position":
      obj["Entries"]["awaydst"]["Player Position"] = value;
      return obj;
      break;
    case "awaydst ID":
      obj["Entries"]["awaydst"]["ID"] = value;
      return obj;
      break;
    case "awayk Player Name":
      obj["Entries"]["awayk"]["Player Name"] = value;
      return obj;
      break;
    case "awayk Points":
      obj["Entries"]["awayk"]["Points"] = value;
      return obj;
      break;
    case "awayk Player Position":
      obj["Entries"]["awayk"]["Player Position"] = value;
      return obj;
      break;
    case "awayk ID":
      obj["Entries"]["awayk"]["ID"] = value;
      return obj;
      break;
    case "homeqb Player Name":
      obj["Entries"]["homeqb"]["Player Name"] = value;
      return obj;
      break;
    case "homeqb Points":
      obj["Entries"]["homeqb"]["Points"] = value;
      return obj;
      break;
    case "homeqb Player Position":
      obj["Entries"]["homeqb"]["Player Position"] = value;
      return obj;
      break;
    case "homeqb ID":
      obj["Entries"]["homeqb"]["ID"] = value;
      return obj;
      break;
    case "homerb Player Name":
      obj["Entries"]["homerb"]["Player Name"] = value;
      return obj;
      break;
    case "homerb Points":
      obj["Entries"]["homerb"]["Points"] = value;
      return obj;
      break;
    case "homerb Player Position":
      obj["Entries"]["homerb"]["Player Position"] = value;
      return obj;
      break;
    case "homerb ID":
      obj["Entries"]["homerb"]["ID"] = value;
      return obj;
      break;
    case "homewr1 Player Name":
      obj["Entries"]["homewr1"]["Player Name"] = value;
      return obj;
      break;
    case "homewr1 Points":
      obj["Entries"]["homewr1"]["Points"] = value;
      return obj;
      break;
    case "homewr1 Player Position":
      obj["Entries"]["homewr1"]["Player Position"] = value;
      return obj;
      break;
    case "homewr1 ID":
      obj["Entries"]["homewr1"]["ID"] = value;
      return obj;
      break;
    case "homewr2 Player Name":
      obj["Entries"]["homewr2"]["Player Name"] = value;
      return obj;
      break;
    case "homewr2 Points":
      obj["Entries"]["homewr2"]["Points"] = value;
      return obj;
      break;
    case "homewr2 Player Position":
      obj["Entries"]["homewr2"]["Player Position"] = value;
      return obj;
      break;
    case "homewr2 ID":
      obj["Entries"]["homewr2"]["ID"] = value;
      return obj;
      break;
    case "homete Player Name":
      obj["Entries"]["homete"]["Player Name"] = value;
      return obj;
      break;
    case "homete Points":
      obj["Entries"]["homete"]["Points"] = value;
      return obj;
      break;
    case "homete Player Position":
      obj["Entries"]["homete"]["Player Position"] = value;
      return obj;
      break;
    case "homete ID":
      obj["Entries"]["homete"]["ID"] = value;
      return obj;
      break;
    case "homeflex1 Player Name":
      obj["Entries"]["homeflex1"]["Player Name"] = value;
      return obj;
      break;
    case "homeflex1 Points":
      obj["Entries"]["homeflex1"]["Points"] = value;
      return obj;
      break;
    case "homeflex1 Player Position":
      obj["Entries"]["homeflex1"]["Player Position"] = value;
      return obj;
      break;
    case "homeflex1 ID":
      obj["Entries"]["homeflex1"]["ID"] = value;
      return obj;
      break;
    case "homeflex2 Player Name":
      obj["Entries"]["homeflex2"]["Player Name"] = value;
      return obj;
      break;
    case "homeflex2 Points":
      obj["Entries"]["homeflex2"]["Points"] = value;
      return obj;
      break;
    case "homeflex2 Player Position":
      obj["Entries"]["homeflex2"]["Player Position"] = value;
      return obj;
      break;
    case "homeflex2 ID":
      obj["Entries"]["homeflex2"]["ID"] = value;
      return obj;
      break;
    case "homedst Player Name":
      obj["Entries"]["homedst"]["Player Name"] = value;
      return obj;
      break;
    case "homedst Points":
      obj["Entries"]["homedst"]["Points"] = value;
      return obj;
      break;
    case "homedst Player Position":
      obj["Entries"]["homedst"]["Player Position"] = value;
      return obj;
      break;
    case "homedst ID":
      obj["Entries"]["homedst"]["ID"] = value;
      return obj;
      break;
    case "homek Player Name":
      obj["Entries"]["homek"]["Player Name"] = value;
      return obj;
      break;
    case "homek Points":
      obj["Entries"]["homek"]["Points"] = value;
      return obj;
      break;
    case "homek Player Position":
      obj["Entries"]["homek"]["Player Position"] = value;
      return obj;
      break;
    case "homek ID":
      obj["Entries"]["homek"]["ID"] = value;
      return obj;
      break;
    default:
      return obj;
  }
}

/**
 * sets property of specied boxscore object 
 *
 * @param {object} boxscore object you want to modify
 * @param {string} property you want to modify
 * @param {number/string} value to set property to
 * @return {boolean} returns modified object
 */
function setPlayoffBoxscoreObj(obj, property, value){
  if(DEBUG) console.log(`@param obj: $obj, property: ${property}, value: ${value}`);
  switch(property){
    case "Type":
      obj["Entries"]["awayqb"]["Type"] = value;
      obj["Entries"]["awayrb"]["Type"] = value;
      obj["Entries"]["awaywr1"]["Type"] = value;
      obj["Entries"]["awaywr2"]["Type"] = value;
      obj["Entries"]["awayte"]["Type"] = value;
      obj["Entries"]["awayflex1"]["Type"] = value;
      obj["Entries"]["awayflex2"]["Type"] = value;
      obj["Entries"]["awaydst"]["Type"] = value;
      obj["Entries"]["awayk"]["Type"] = value;
      obj["Entries"]["homeqb"]["Type"] = value;
      obj["Entries"]["homerb"]["Type"] = value;
      obj["Entries"]["homewr1"]["Type"] = value;
      obj["Entries"]["homewr2"]["Type"] = value;
      obj["Entries"]["homete"]["Type"] = value;
      obj["Entries"]["homeflex1"]["Type"] = value;
      obj["Entries"]["homeflex2"]["Type"] = value;
      obj["Entries"]["homedst"]["Type"] = value;
      obj["Entries"]["homek"]["Type"] = value;
      obj["Finals"]["Type"] = value;
      return obj;
      break;
    case "Year":
      value = value < 2011 ? 2011 : value; //year sanity check
      obj["Entries"]["awayqb"]["Year"] = value;
      obj["Entries"]["awayrb"]["Year"] = value;
      obj["Entries"]["awaywr1"]["Year"] = value;
      obj["Entries"]["awaywr2"]["Year"] = value;
      obj["Entries"]["awayte"]["Year"] = value;
      obj["Entries"]["awayflex1"]["Year"] = value;
      obj["Entries"]["awayflex2"]["Year"] = value;
      obj["Entries"]["awaydst"]["Year"] = value;
      obj["Entries"]["awayk"]["Year"] = value;
      obj["Entries"]["homeqb"]["Year"] = value;
      obj["Entries"]["homerb"]["Year"] = value;
      obj["Entries"]["homewr1"]["Year"] = value;
      obj["Entries"]["homewr2"]["Year"] = value;
      obj["Entries"]["homete"]["Year"] = value;
      obj["Entries"]["homeflex1"]["Year"] = value;
      obj["Entries"]["homeflex2"]["Year"] = value;
      obj["Entries"]["homedst"]["Year"] = value;
      obj["Entries"]["homek"]["Year"] = value;
      obj["Finals"]["Year"] = value;
      return obj;
      break;
    case "Away Team":
      obj["Entries"]["awayqb"]["Away Team"] = value;
      obj["Entries"]["awayrb"]["Away Team"] = value;
      obj["Entries"]["awaywr1"]["Away Team"] = value;
      obj["Entries"]["awaywr2"]["Away Team"] = value;
      obj["Entries"]["awayte"]["Away Team"] = value;
      obj["Entries"]["awayflex1"]["Away Team"] = value;
      obj["Entries"]["awayflex2"]["Away Team"] = value;
      obj["Entries"]["awaydst"]["Away Team"] = value;
      obj["Entries"]["awayk"]["Away Team"] = value;
      obj["Entries"]["homeqb"]["Away Team"] = value;
      obj["Entries"]["homerb"]["Away Team"] = value;
      obj["Entries"]["homewr1"]["Away Team"] = value;
      obj["Entries"]["homewr2"]["Away Team"] = value;
      obj["Entries"]["homete"]["Away Team"] = value;
      obj["Entries"]["homeflex1"]["Away Team"] = value;
      obj["Entries"]["homeflex2"]["Away Team"] = value;
      obj["Entries"]["homedst"]["Away Team"] = value;
      obj["Entries"]["homek"]["Away Team"] = value;
      obj["Finals"]["Away Team"] = value;
      return obj;
      break;
    case "Home Team":
      obj["Entries"]["awayqb"]["Home Team"] = value;
      obj["Entries"]["awayrb"]["Home Team"] = value;
      obj["Entries"]["awaywr1"]["Home Team"] = value;
      obj["Entries"]["awaywr2"]["Home Team"] = value;
      obj["Entries"]["awayte"]["Home Team"] = value;
      obj["Entries"]["awayflex1"]["Home Team"] = value;
      obj["Entries"]["awayflex2"]["Home Team"] = value;
      obj["Entries"]["awaydst"]["Home Team"] = value;
      obj["Entries"]["awayk"]["Home Team"] = value;
      obj["Entries"]["homeqb"]["Home Team"] = value;
      obj["Entries"]["homerb"]["Home Team"] = value;
      obj["Entries"]["homewr1"]["Home Team"] = value;
      obj["Entries"]["homewr2"]["Home Team"] = value;
      obj["Entries"]["homete"]["Home Team"] = value;
      obj["Entries"]["homeflex1"]["Home Team"] = value;
      obj["Entries"]["homeflex2"]["Home Team"] = value;
      obj["Entries"]["homedst"]["Home Team"] = value;
      obj["Entries"]["homek"]["Home Team"] = value;
      obj["Finals"]["Home Team"] = value;
      return obj;
      break;
    case "Away Seed":
      obj["Finals"]["Away Seed"] = value;
      return obj;
      break;
    case "Home Seed":
      obj["Finals"]["Home Seed"] = value;
      return obj;
      break;
    case "ID":
      obj["Entries"]["awayqb"]["Game ID"] = value;
      obj["Entries"]["awayrb"]["Game ID"] = value;
      obj["Entries"]["awaywr1"]["Game ID"] = value;
      obj["Entries"]["awaywr2"]["Game ID"] = value;
      obj["Entries"]["awayte"]["Game ID"] = value;
      obj["Entries"]["awayflex1"]["Game ID"] = value;
      obj["Entries"]["awayflex2"]["Game ID"] = value;
      obj["Entries"]["awaydst"]["Game ID"] = value;
      obj["Entries"]["awayk"]["Game ID"] = value;
      obj["Entries"]["homeqb"]["Game ID"] = value;
      obj["Entries"]["homerb"]["Game ID"] = value;
      obj["Entries"]["homewr1"]["Game ID"] = value;
      obj["Entries"]["homewr2"]["Game ID"] = value;
      obj["Entries"]["homete"]["Game ID"] = value;
      obj["Entries"]["homeflex1"]["Game ID"] = value;
      obj["Entries"]["homeflex2"]["Game ID"] = value;
      obj["Entries"]["homedst"]["Game ID"] = value;
      obj["Entries"]["homek"]["Game ID"] = value;
      obj["Finals"]["ID"] = value;
      return obj;
      break;
    case "Away Team Score":
      obj["Finals"]["Away Team Score"] = value;
      return obj;
      break;
    case "Home Team Score":
      obj["Finals"]["Home Team Score"] = value;
      return obj;
      break;
    case "HFA":
      obj["Finals"]["HFA"] = value;
      return obj;
      break;
    case "awayqb Player Name":
      obj["Entries"]["awayqb"]["Player Name"] = value;
      return obj;
      break;
    case "awayqb Points":
      obj["Entries"]["awayqb"]["Points"] = value;
      return obj;
      break;
    case "awayqb Player Position":
      obj["Entries"]["awayqb"]["Player Position"] = value;
      return obj;
      break;
    case "awayqb ID":
      obj["Entries"]["awayqb"]["ID"] = value;
      return obj;
      break;
    case "awayrb Player Name":
      obj["Entries"]["awayrb"]["Player Name"] = value;
      return obj;
      break;
    case "awayrb Points":
      obj["Entries"]["awayrb"]["Points"] = value;
      return obj;
      break;
    case "awayrb Player Position":
      obj["Entries"]["awayrb"]["Player Position"] = value;
      return obj;
      break;
    case "awayrb ID":
      obj["Entries"]["awayrb"]["ID"] = value;
      return obj;
      break;
    case "awaywr1 Player Name":
      obj["Entries"]["awaywr1"]["Player Name"] = value;
      return obj;
      break;
    case "awaywr1 Points":
      obj["Entries"]["awaywr1"]["Points"] = value;
      return obj;
      break;
    case "awaywr1 Player Position":
      obj["Entries"]["awaywr1"]["Player Position"] = value;
      return obj;
      break;
      case "awaywr1 ID":
      obj["Entries"]["awaywr1"]["ID"] = value;
      return obj;
      break;
    case "awaywr2 Player Name":
      obj["Entries"]["awaywr2"]["Player Name"] = value;
      return obj;
      break;
    case "awaywr2 Points":
      obj["Entries"]["awaywr2"]["Points"] = value;
      return obj;
      break;
    case "awaywr2 Player Position":
      obj["Entries"]["awaywr2"]["Player Position"] = value;
      return obj;
      break;
    case "awaywr2 ID":
      obj["Entries"]["awaywr2"]["ID"] = value;
      return obj;
      break;
    case "awayte Player Name":
      obj["Entries"]["awayte"]["Player Name"] = value;
      return obj;
      break;
    case "awayte Points":
      obj["Entries"]["awayte"]["Points"] = value;
      return obj;
      break;
    case "awayte Player Position":
      obj["Entries"]["awayte"]["Player Position"] = value;
      return obj;
      break;
    case "awayte ID":
      obj["Entries"]["awayte"]["ID"] = value;
      return obj;
      break;
    case "awayflex1 Player Name":
      obj["Entries"]["awayflex1"]["Player Name"] = value;
      return obj;
      break;
    case "awayflex1 Points":
      obj["Entries"]["awayflex1"]["Points"] = value;
      return obj;
      break;
    case "awayflex1 Player Position":
      obj["Entries"]["awayflex1"]["Player Position"] = value;
      return obj;
      break;
    case "awayflex1 ID":
      obj["Entries"]["awayflex1"]["ID"] = value;
      return obj;
      break;
    case "awayflex2 Player Name":
      obj["Entries"]["awayflex2"]["Player Name"] = value;
      return obj;
      break;
    case "awayflex2 Points":
      obj["Entries"]["awayflex2"]["Points"] = value;
      return obj;
      break;
    case "awayflex2 Player Position":
      obj["Entries"]["awayflex2"]["Player Position"] = value;
      return obj;
      break;
    case "awayflex2 ID":
      obj["Entries"]["awayflex2"]["ID"] = value;
      return obj;
      break;
    case "awaydst Player Name":
      obj["Entries"]["awaydst"]["Player Name"] = value;
      return obj;
      break;
    case "awaydst Points":
      obj["Entries"]["awaydst"]["Points"] = value;
      return obj;
      break;
    case "awaydst Player Position":
      obj["Entries"]["awaydst"]["Player Position"] = value;
      return obj;
      break;
    case "awaydst ID":
      obj["Entries"]["awaydst"]["ID"] = value;
      return obj;
      break;
    case "awayk Player Name":
      obj["Entries"]["awayk"]["Player Name"] = value;
      return obj;
      break;
    case "awayk Points":
      obj["Entries"]["awayk"]["Points"] = value;
      return obj;
      break;
    case "awayk Player Position":
      obj["Entries"]["awayk"]["Player Position"] = value;
      return obj;
      break;
    case "awayk ID":
      obj["Entries"]["awayk"]["ID"] = value;
      return obj;
      break;
    case "homeqb Player Name":
      obj["Entries"]["homeqb"]["Player Name"] = value;
      return obj;
      break;
    case "homeqb Points":
      obj["Entries"]["homeqb"]["Points"] = value;
      return obj;
      break;
    case "homeqb Player Position":
      obj["Entries"]["homeqb"]["Player Position"] = value;
      return obj;
      break;
    case "homeqb ID":
      obj["Entries"]["homeqb"]["ID"] = value;
      return obj;
      break;
    case "homerb Player Name":
      obj["Entries"]["homerb"]["Player Name"] = value;
      return obj;
      break;
    case "homerb Points":
      obj["Entries"]["homerb"]["Points"] = value;
      return obj;
      break;
    case "homerb Player Position":
      obj["Entries"]["homerb"]["Player Position"] = value;
      return obj;
      break;
    case "homerb ID":
      obj["Entries"]["homerb"]["ID"] = value;
      return obj;
      break;
    case "homewr1 Player Name":
      obj["Entries"]["homewr1"]["Player Name"] = value;
      return obj;
      break;
    case "homewr1 Points":
      obj["Entries"]["homewr1"]["Points"] = value;
      return obj;
      break;
    case "homewr1 Player Position":
      obj["Entries"]["homewr1"]["Player Position"] = value;
      return obj;
      break;
    case "homewr1 ID":
      obj["Entries"]["homewr1"]["ID"] = value;
      return obj;
      break;
    case "homewr2 Player Name":
      obj["Entries"]["homewr2"]["Player Name"] = value;
      return obj;
      break;
    case "homewr2 Points":
      obj["Entries"]["homewr2"]["Points"] = value;
      return obj;
      break;
    case "homewr2 Player Position":
      obj["Entries"]["homewr2"]["Player Position"] = value;
      return obj;
      break;
    case "homewr2 ID":
      obj["Entries"]["homewr2"]["ID"] = value;
      return obj;
      break;
    case "homete Player Name":
      obj["Entries"]["homete"]["Player Name"] = value;
      return obj;
      break;
    case "homete Points":
      obj["Entries"]["homete"]["Points"] = value;
      return obj;
      break;
    case "homete Player Position":
      obj["Entries"]["homete"]["Player Position"] = value;
      return obj;
      break;
    case "homete ID":
      obj["Entries"]["homete"]["ID"] = value;
      return obj;
      break;
    case "homeflex1 Player Name":
      obj["Entries"]["homeflex1"]["Player Name"] = value;
      return obj;
      break;
    case "homeflex1 Points":
      obj["Entries"]["homeflex1"]["Points"] = value;
      return obj;
      break;
    case "homeflex1 Player Position":
      obj["Entries"]["homeflex1"]["Player Position"] = value;
      return obj;
      break;
    case "homeflex1 ID":
      obj["Entries"]["homeflex1"]["ID"] = value;
      return obj;
      break;
    case "homeflex2 Player Name":
      obj["Entries"]["homeflex2"]["Player Name"] = value;
      return obj;
      break;
    case "homeflex2 Points":
      obj["Entries"]["homeflex2"]["Points"] = value;
      return obj;
      break;
    case "homeflex2 Player Position":
      obj["Entries"]["homeflex2"]["Player Position"] = value;
      return obj;
      break;
    case "homeflex2 ID":
      obj["Entries"]["homeflex2"]["ID"] = value;
      return obj;
      break;
    case "homedst Player Name":
      obj["Entries"]["homedst"]["Player Name"] = value;
      return obj;
      break;
    case "homedst Points":
      obj["Entries"]["homedst"]["Points"] = value;
      return obj;
      break;
    case "homedst Player Position":
      obj["Entries"]["homedst"]["Player Position"] = value;
      return obj;
      break;
    case "homedst ID":
      obj["Entries"]["homedst"]["ID"] = value;
      return obj;
      break;
    case "homek Player Name":
      obj["Entries"]["homek"]["Player Name"] = value;
      return obj;
      break;
    case "homek Points":
      obj["Entries"]["homek"]["Points"] = value;
      return obj;
      break;
    case "homek Player Position":
      obj["Entries"]["homek"]["Player Position"] = value;
      return obj;
      break;
    case "homek ID":
      obj["Entries"]["homek"]["ID"] = value;
      return obj;
      break;
    default:
      return obj;
  }
}

/**
 * adds scores from boxscore to All Time Scoring Sheet 
 *
 * @param {object} scores
 * @param {object} boxscore
 * @return {object} returns modified scoring sheet
 */
function addAllTimeScores(scores, boxscore){
  let year = boxscore["Finals"]["Year"];
  let keeys = Object.keys(boxscore["Entries"]);
  
  if(DEBUG) console.log(`Processing Scores. Adding boxscore entries...`);
  for(let slot of keeys){
    let playerName = boxscore["Entries"][slot][`Player Name`];
    let pos,points,starts,avg;
    if(!scores[playerName]){
      if(DEBUG) console.log(`Player ${playerName} does not exist in score table! Adding new entry...`);
      scores[playerName] = {};
      let keys;
      for(let [index,row] of Object.entries(scores)){
        if(index == -1){
          continue;
        }
        keys = Object.keys(row);
        break;
      }
      for(let header of keys){
        switch(header){
          case "POS":
            pos = boxscore["Entries"][slot][`Player Position`];
            if(DEBUG) console.log(`Adding ${playerName} position ${pos}`);
            scores[playerName][header] = pos;
            break;
          case "Name":
            if(DEBUG) console.log(`Adding ${playerName} name ${playerName}`);
            scores[playerName][header] = playerName;
            break;
          case "Points":
            points = boxscore["Entries"][slot][`Points`];
            if(DEBUG) console.log(`Adding ${playerName} points ${points}`);
            scores[playerName][header] = points;
            break;
          case "Starts":
            starts = 1;
            if(DEBUG) console.log(`Adding ${playerName} starts ${starts}`);
            scores[playerName][header] = starts;
            break;
          case "Avg":
            if(DEBUG) console.log(`Adding ${playerName} avg ${points}`);
            scores[playerName][header] = points;
            break;
          case "Rank":
          case "PosRank":
            scores[playerName][header] = 0;
            break;
          default:
            scores[playerName][header] = "";
            let split = header.split(" ");
            let homeAway = slot.indexOf("away") > -1 ? "Away Team" : "Home Team";
            if((split[0] == teams[boxscore["Entries"][slot][homeAway]]["Short Code"]) || (split[0] == year)){
              if(DEBUG) console.log(`Processing ${playerName} ${split[0]} stats...`);
              switch(split[1]){
                case "Points":
                  points = boxscore["Entries"][slot][`Points`];
                  if(DEBUG) console.log(`Adding ${playerName} ${split[0]} points ${points}`);
                  scores[playerName][header] = points;
                  break;
                case "Starts":
                  starts = 1;
                  if(DEBUG) console.log(`Adding ${playerName} ${split[0]} starts ${starts}`);
                  scores[playerName][header] = starts;
                  break;
                case "Avg":
                  if(DEBUG) console.log(`Adding ${playerName} ${split[0]} avg ${points}`);
                  scores[playerName][header] = points;
                  break;
                case "Rank":
                case "PosRank":
                  scores[playerName][header] = 0;
                  break;
              }
            }
        }
      }
    } else {
      if(DEBUG) console.log(`Player ${playerName} exists in score table! Processing Results...`);
      for(let header of Object.keys(scores[playerName])){
        switch(header){
          case "POS":
          case "Name":
            break;
          case "Points":
            points = !isNaN(parseInt(scores[playerName][`Points`])) ? parseInt(scores[playerName][`Points`]) + boxscore["Entries"][slot][`Points`]: boxscore["Entries"][slot][`Points`];
            if(DEBUG) console.log(`Updating ${playerName} points ${points}`);
            scores[playerName][header] = points;
            break;
          case "Starts":
            starts = !isNaN(parseInt(scores[playerName][`Starts`])) ? parseInt(scores[playerName][`Starts`]) + 1 : 1;
            if(DEBUG) console.log(`Updating ${playerName} starts ${starts}`);
            scores[playerName][header] = starts;
            break;
          case "Avg":
            avg = points / starts;
            if(DEBUG) console.log(`Updating ${playerName} avg ${avg}`);
            scores[playerName][header] = avg.toFixed(2);
            break;
          case "Rank":
          case "PosRank":
            break;
          default:
            let split = header.split(" ");
            let homeAway = slot.indexOf("away") > -1 ? "Away Team" : "Home Team";
            if((split[0] == teams[boxscore["Entries"][slot][homeAway]]["Short Code"]) || (split[0] == year)){
              if(DEBUG) console.log(`Processing ${playerName} ${split[0]} stats...`);
              switch(split[1]){
                case "Points":
                  points = !isNaN(parseInt(scores[playerName][`${split[0]} Points`])) ? parseInt(scores[playerName][`${split[0]} Points`]) + boxscore["Entries"][slot][`Points`] : boxscore["Entries"][slot][`Points`];
                  if(DEBUG) console.log(`Updating ${playerName} ${split[0]} points ${points}`);
                  scores[playerName][header] = points;
                  break;
                case "Starts":
                  starts = !isNaN(parseInt(scores[playerName][`${split[0]} Starts`])) ? parseInt(scores[playerName][`${split[0]} Starts`]) + 1 : 1;
                  if(DEBUG) console.log(`Updating ${playerName} ${split[0]} starts ${starts}`);
                  scores[playerName][header] = starts;
                  break;
                case "Avg":
                  avg = points / starts;
                  if(DEBUG) console.log(`Updating ${playerName} ${split[0]} avg ${avg}`);
                  scores[playerName][header] = avg.toFixed(2);
                  break;
                case "Rank":
                case "PosRank":
                  break;
              }
            }
        }
      }
    }
  }
  if(DEBUG) console.log(`Processing Scores. Ranking Players by All time Score...`);
  scores = rankPlayers(scores); //rank players for all teams
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${teams[boxscore["Finals"]["Away Team"]]["Short Code"]} Score...`);
  scores = rankPlayers(scores,teams[boxscore["Finals"]["Away Team"]]["Short Code"]); //rank players for away team
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${teams[boxscore["Finals"]["Home Team"]]["Short Code"]} Score...`);
  scores = rankPlayers(scores,teams[boxscore["Finals"]["Home Team"]]["Short Code"]); //rank players for home team
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${year} Score...`);
  scores = rankPlayers(scores,year); //rank players for season

  scores = LeagueofBrothersFunctions.sortObject(scores,"Points", "Name");

  return scores;
}
/**
 * adds scores from boxscore to the Season Scoring Sheet 
 *
 * @param {object} scores
 * @param {object} boxscore
 * @param {object} allTimeScores
 * @return {object} returns modified scoring sheet
 */
function addSeasonScores(scores, boxscore, allTimeScores){
  let year = boxscore["Finals"]["Year"];
  let keeys = Object.keys(boxscore["Entries"]);
  
  if(DEBUG) console.log(`Processing Scores. Adding boxscore entries...`);
  for(let slot of keeys){
    let playerName = boxscore["Entries"][slot][`Player Name`];
    let pos,points,starts,avg,posRank,rank;
    if(!scores[playerName]){
      if(DEBUG) console.log(`Player ${playerName} does not exist in score table! Adding new entry...`);
      scores[playerName] = {};
      let keys;
      for(let [index,row] of Object.entries(scores)){
        if(index == -1){
          continue;
        }
        keys = Object.keys(row);
        break;
      }
      for(let header of keys){
        switch(header){
          case "POS":
            pos = boxscore["Entries"][slot][`Player Position`];
            if(DEBUG) console.log(`Adding ${playerName} position ${pos}`);
            scores[playerName][header] = pos;
            break;
          case "Player Name":
            if(DEBUG) console.log(`Adding ${playerName} name ${playerName}`);
            scores[playerName][header] = playerName;
            break;
          case "Points":
            points = boxscore["Entries"][slot][`Points`];
            if(DEBUG) console.log(`Adding ${playerName} points ${points}`);
            scores[playerName][header] = points;
            break;
          case "Starts":
            starts = 1;
            if(DEBUG) console.log(`Adding ${playerName} starts ${starts}`);
            scores[playerName][header] = starts;
            break;
          case "Avg":
            if(DEBUG) console.log(`Adding ${playerName} avg ${points}`);
            scores[playerName][header] = points;
            break;
          case "Rank":
            rank = allTimeScores[playerName][`${year} Rank`];
            if(DEBUG) console.log(`Updating ${playerName} rank ${rank}`);
            scores[playerName][header] = rank;
            break;
          case "PosRank":
            posRank = allTimeScores[playerName][`${year} PosRank`];
            if(DEBUG) console.log(`Updating ${playerName} posrank ${posRank}`);
            scores[playerName][header] = posRank;
            break;
          default:
            scores[playerName][header] = "";
            let split = header.split(" ");
            let homeAway = slot.indexOf("away") > -1 ? "Away Team" : "Home Team";
            if(split[0] == teams[boxscore["Entries"][slot][homeAway]]["Short Code"]){
              if(DEBUG) console.log(`Processing ${playerName} ${split[0]} stats...`);
              switch(split[1]){
                case "Points":
                  points = boxscore["Entries"][slot][`Points`];
                  if(DEBUG) console.log(`Adding ${playerName} ${split[0]} points ${points}`);
                  scores[playerName][header] = points;
                  break;
                case "Starts":
                  starts = 1;
                  if(DEBUG) console.log(`Adding ${playerName} ${split[0]} starts ${starts}`);
                  scores[playerName][header] = starts;
                  break;
                case "Avg":
                  if(DEBUG) console.log(`Adding ${playerName} ${split[0]} avg ${points}`);
                  scores[playerName][header] = points;
                  break;
                case "Rank":
                case "PosRank":
                  scores[playerName][header] = 0;
                  break;
              }
            }
        }
      }
    } else {
      if(DEBUG) console.log(`Player ${playerName} exists in score table! Processing Results...`);
      for(let header of Object.keys(scores[playerName])){
        switch(header){
          case "POS":
          case "Name":
            break;
          case "Points":
            points = allTimeScores[playerName][`${year} Points`];
            if(DEBUG) console.log(`Updating ${playerName} points ${points}`);
            scores[playerName][header] = points;
            break;
          case "Starts":
            starts = allTimeScores[playerName][`${year} Starts`];
            if(DEBUG) console.log(`Updating ${playerName} starts ${starts}`);
            scores[playerName][header] = starts;
            break;
          case "Avg":
            avg = allTimeScores[playerName][`${year} Avg`];
            if(DEBUG) console.log(`Updating ${playerName} avg ${avg}`);
            scores[playerName][header] = avg;
            break;
          case "Rank":
            rank = allTimeScores[playerName][`${year} Rank`];
            if(DEBUG) console.log(`Updating ${playerName} rank ${rank}`);
            scores[playerName][header] = rank;
            break;
          case "PosRank":
            posRank = allTimeScores[playerName][`${year} PosRank`];
            if(DEBUG) console.log(`Updating ${playerName} posrank ${posRank}`);
            scores[playerName][header] = posRank;
            break;
          default:
            let split = header.split(" ");
            let homeAway = slot.indexOf("away") > -1 ? "Away Team" : "Home Team";
            if((split[0] == teams[boxscore["Entries"][slot][homeAway]]["Short Code"])){
              if(DEBUG) console.log(`Processing ${playerName} ${split[0]} stats...`);
              switch(split[1]){
                case "Points":
                  points = !isNaN(parseInt(scores[playerName][`${split[0]} Points`])) ? parseInt(scores[playerName][`${split[0]} Points`]) + boxscore["Entries"][slot][`Points`] :  boxscore["Entries"][slot][`Points`];
                  if(DEBUG) console.log(`Updating ${playerName} ${split[0]} points ${points}`);
                  scores[playerName][header] = points;
                  break;
                case "Starts":
                  starts = !isNaN(parseInt(scores[playerName][`${split[0]} Starts`])) ? parseInt(scores[playerName][`${split[0]} Starts`]) + 1 : 1;
                  if(DEBUG) console.log(`Updating ${playerName} ${split[0]} starts ${starts}`);
                  scores[playerName][header] = starts;
                  break;
                case "Avg":
                  avg = points / starts;
                  if(DEBUG) console.log(`Updating ${playerName} ${split[0]} avg ${avg}`);
                  scores[playerName][header] = avg.toFixed(2);
                  break;
                case "Rank":
                case "PosRank":
                  break;
              }
            }
        }
      }
    }
  }
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${teams[boxscore["Finals"]["Away Team"]]["Short Code"]} Score...`);
  scores = rankPlayers(scores,teams[boxscore["Finals"]["Away Team"]]["Short Code"], "Player Name"); //rank players for away team
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${teams[boxscore["Finals"]["Home Team"]]["Short Code"]} Score...`);
  scores = rankPlayers(scores,teams[boxscore["Finals"]["Home Team"]]["Short Code"], "Player Name"); //rank players for home team

  scores = LeagueofBrothersFunctions.sortObject(scores,"Points", "Player Name");

  return scores;
}
/**
 * adds scores from boxscore to the Team Scoring Sheet 
 *
 * @param {object} scores
 * @param {object} boxscore
 * @param {object} allTimeScores
 * @param {object} seasonScores
 * @param {string} awayHome
 * @return {object} returns modified scoring sheet
 */
function addTeamScores(scores, boxscore, allTimeScores, seasonScores, awayHome){
  let year = boxscore["Finals"]["Year"];
  let keeys = Object.keys(boxscore["Entries"]);
  let team;
  if(awayHome == "away")
    team = teams[boxscore["Finals"]["Away Team"]]["Short Code"];
  else if(awayHome == "home")
    team = teams[boxscore["Finals"]["Home Team"]]["Short Code"];
  
  if(DEBUG) console.log(`Processing Scores. Adding boxscore entries...`);
  for(let slot of keeys){
    if(slot.indexOf(awayHome) == -1)
      continue;
    let playerName = boxscore["Entries"][slot][`Player Name`];
    let pos,points,starts,avg,posRank,rank;
    if(!scores[playerName]){
      if(DEBUG) console.log(`Player ${playerName} does not exist in score table! Adding new entry...`);
      scores[playerName] = {};
      let keys;
      for(let [index,row] of Object.entries(scores)){
        if(index == -1){
          continue;
        }
        keys = Object.keys(row);
        break;
      }
      for(let header of keys){
        switch(header){
          case "POS":
            pos = boxscore["Entries"][slot][`Player Position`];
            if(DEBUG) console.log(`Adding ${playerName} position ${pos}`);
            scores[playerName][header] = pos;
            break;
          case "Player Name":
            if(DEBUG) console.log(`Adding ${playerName} name ${playerName}`);
            scores[playerName][header] = playerName;
            break;
          case "Points":
            points = boxscore["Entries"][slot][`Points`];
            if(DEBUG) console.log(`Adding ${playerName} points ${points}`);
            scores[playerName][header] = points;
            break;
          case "Starts":
            starts = 1;
            if(DEBUG) console.log(`Adding ${playerName} starts ${starts}`);
            scores[playerName][header] = starts;
            break;
          case "Avg":
            if(DEBUG) console.log(`Adding ${playerName} avg ${points}`);
            scores[playerName][header] = points;
            break;
          case "Rank":
            rank = allTimeScores[playerName][`${team} Rank`];
            if(DEBUG) console.log(`Updating ${playerName} rank ${rank}`);
            scores[playerName][header] = rank;
            break;
          case "PosRank":
            posRank = allTimeScores[playerName][`${team} PosRank`];
            if(DEBUG) console.log(`Updating ${playerName} posrank ${posRank}`);
            scores[playerName][header] = posRank;
            break;
          default:
            scores[playerName][header] = "";
            let split = header.split(" ");
            if(split[0] == year){
              if(DEBUG) console.log(`Processing ${playerName} ${split[0]} stats...`);
              switch(split[1]){
                case "Points":
                  points = seasonScores[playerName][`${team} Points`];
                  if(DEBUG) console.log(`Adding ${playerName} ${split[0]} points ${points}`);
                  scores[playerName][header] = points;
                  break;
                case "Starts":
                  starts = seasonScores[playerName][`${team} Starts`];;
                  if(DEBUG) console.log(`Adding ${playerName} ${split[0]} starts ${starts}`);
                  scores[playerName][header] = starts;
                  break;
                case "Avg":
                  avg = seasonScores[playerName][`${team} Avg`];
                  if(DEBUG) console.log(`Adding ${playerName} ${split[0]} avg ${avg}`);
                  scores[playerName][header] = avg;
                  break;
                case "Rank":
                  rank = seasonScores[playerName][`${team} Rank`];
                  if(DEBUG) console.log(`Adding ${playerName} ${split[0]} rank ${rank}`);
                  scores[playerName][header] = rank;
                  break;
                case "PosRank":
                  posRank = seasonScores[playerName][`${team} PosRank`];
                  if(DEBUG) console.log(`Adding ${playerName} ${split[0]} posrank ${posRank}`);
                  scores[playerName][header] = posRank;
                  break;
              }
            }
        }
      }
    } else {
      if(DEBUG) console.log(`Player ${playerName} exists in score table! Processing Results...`);
      for(let header of Object.keys(scores[playerName])){
        switch(header){
          case "POS":
          case "Player Name":
            break;
          case "Points":
            points = allTimeScores[playerName][`${team} Points`];
            if(DEBUG) console.log(`Adding ${playerName} points ${points}`);
            scores[playerName][header] = points;
            break;
          case "Starts":
            starts = allTimeScores[playerName][`${team} Starts`];
            if(DEBUG) console.log(`Updating ${playerName} starts ${starts}`);
            scores[playerName][header] = starts;
            break;
          case "Avg":
            avg = allTimeScores[playerName][`${team} Avg`];
            if(DEBUG) console.log(`Updating ${playerName} avg ${avg}`);
            scores[playerName][header] = avg;
            break;
          case "Rank":
            rank = allTimeScores[playerName][`${team} Rank`];
            if(DEBUG) console.log(`Updating ${playerName} rank ${rank}`);
            scores[playerName][header] = rank;
            break;
          case "PosRank":
            posRank = allTimeScores[playerName][`${team} PosRank`];
            if(DEBUG) console.log(`Updating ${playerName} posrank ${posRank}`);
            scores[playerName][header] = posRank;
            break;
          default:
            let split = header.split(" ");
            if((split[0] == year)){
              if(DEBUG) console.log(`Processing ${playerName} ${split[0]} stats...`);
              switch(split[1]){
                case "Points":
                  points = seasonScores[playerName][`${team} Points`];
                  if(DEBUG) console.log(`Updating ${playerName} ${split[0]} points ${points}`);
                  scores[playerName][header] = points;
                  break;
                case "Starts":
                  starts = seasonScores[playerName][`${team} Starts`];
                  if(DEBUG) console.log(`Updating ${playerName} ${split[0]} starts ${starts}`);
                  scores[playerName][header] = starts;
                  break;
                case "Avg":
                  avg = seasonScores[playerName][`${team} Avg`];
                  if(DEBUG) console.log(`Updating ${playerName} ${split[0]} avg ${avg}`);
                  scores[playerName][header] = avg;
                  break;
                case "Rank":
                  rank = seasonScores[playerName][`${team} Rank`];
                  if(DEBUG) console.log(`Updating ${playerName} ${split[0]} rank ${rank}`);
                  scores[playerName][header] = rank;
                  break;
                case "PosRank":
                  posRank = seasonScores[playerName][`${team} PosRank`];
                  if(DEBUG) console.log(`Updating ${playerName} ${split[0]} posrank ${rank}`);
                  scores[playerName][header] = posRank;
                  break;
              }
            }
        }
      }
    }
  }
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${teams[boxscore["Finals"]["Away Team"]]["Short Code"]} Score...`);
  scores = rankPlayers(scores,teams[boxscore["Finals"]["Away Team"]]["Short Code"], "Player Name"); //rank players for away team
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${teams[boxscore["Finals"]["Home Team"]]["Short Code"]} Score...`);
  scores = rankPlayers(scores,teams[boxscore["Finals"]["Home Team"]]["Short Code"], "Player Name"); //rank players for home team

  scores = LeagueofBrothersFunctions.sortObject(scores,"Points", "Player Name");

  return scores;
}
/**
 * adds scores from alltime scores to the Player Scoring Sheet 
 *
 * @param {string} playerName
 * @param {number} year
 * @param {object} scores
 * @param {object} allTimeScores
 * @param {object} seasonScores
 * @return {object} returns modified scoring sheet
 */
function addExtraPlayerScores(playerName, year, scores, allTimeScores, seasonScores){

  if(DEBUG) console.log(`Processing ${year} Scores. Adding boxscore entries...`);
  
  let pos,points,starts,avg,posRank,rank;
  
  if(DEBUG) console.log(`Year ${year} exists in score table! Processing Results...`);
  if(year in scores){
    for(let header of Object.keys(scores[year])){
      switch(header){
        case "Year":
          break;
        case "Points":
          points = allTimeScores[playerName][`${year} Points`];
          if(DEBUG) console.log(`Updating ${playerName} ${year} points ${points}`);
          scores[year][header] = points;
          break;
        case "Starts":
          starts = allTimeScores[playerName][`${year} Starts`];
          if(DEBUG) console.log(`Updating ${playerName} ${year} starts ${starts}`);
          scores[year][header] = starts;
          break;
        case "Avg":
          avg = allTimeScores[playerName][`${year} Avg`];
          if(DEBUG) console.log(`Updating ${playerName} ${year} avg ${avg}`);
          scores[year][header] = avg;
          break;
        case "Rank":
          rank = allTimeScores[playerName][`${year} Rank`];
          if(DEBUG) console.log(`Updating ${playerName} ${year} rank ${rank}`);
          scores[year][header] = rank;
          break;
        case "PosRank":
          posRank = allTimeScores[playerName][`${year} PosRank`];
          if(DEBUG) console.log(`Updating ${playerName} ${year} posrank ${posRank}`);
          scores[year][header] = posRank;
          break;
        default:
          let split = header.split(" ");
          
          if(DEBUG) console.log(`Processing ${playerName} ${year} ${split[0]} stats...`);
          switch(split[1]){
            case "Points":
              points = seasonScores[playerName][`${split[0]} Points`];
              if(DEBUG) console.log(`Updating ${playerName} ${year} ${split[0]} points ${points}`);
              scores[year][header] = points;
              break;
            case "Starts":
              starts = seasonScores[playerName][`${split[0]} Starts`];
              if(DEBUG) console.log(`Updating ${playerName} ${year} ${split[0]} starts ${starts}`);
              scores[year][header] = starts;
              break;
            case "Avg":
              avg = seasonScores[playerName][`${split[0]} Avg`];
              if(DEBUG) console.log(`Updating ${playerName} ${year} ${split[0]} avg ${avg}`);
              scores[year][header] = avg;
              break;
            case "Rank":
              rank = seasonScores[playerName][`${split[0]} Rank`];
              if(DEBUG) console.log(`Updating ${playerName} ${year} ${split[0]} rank ${rank}`);
              scores[year][header] = rank;
              break;
            case "PosRank":
              posRank = seasonScores[playerName][`${split[0]} PosRank`];
              if(DEBUG) console.log(`Updating ${playerName} ${year} ${split[0]} posrank ${posRank}`);
              scores[year][header] = posRank;
              break;
          }
          
      }
    }
  }
  if(DEBUG) console.log(`Processing Alltime Scores. Adding boxscore entries...`);
  for(let header of Object.keys(scores["Alltime"])){
    switch(header){
      case "Year":
        break;
      case "Points":
        points = allTimeScores[playerName][`Points`];
        if(DEBUG) console.log(`Updating ${playerName} points ${points}`);
        scores["Alltime"][header] = points;
        break;
      case "Starts":
        starts = allTimeScores[playerName][`Starts`];
        if(DEBUG) console.log(`Updating ${playerName} "Alltime" starts ${starts}`);
        scores["Alltime"][header] = starts;
        break;
      case "Avg":
        avg = allTimeScores[playerName][`Avg`];
        if(DEBUG) console.log(`Updating ${playerName} "Alltime" avg ${avg}`);
        scores["Alltime"][header] = avg;
        break;
      case "Rank":
        rank = allTimeScores[playerName][`Rank`];
        if(DEBUG) console.log(`Updating ${playerName} "Alltime" rank ${rank}`);
        scores["Alltime"][header] = rank;
        break;
      case "PosRank":
        posRank = allTimeScores[playerName][`PosRank`];
        if(DEBUG) console.log(`Updating ${playerName} "Alltime" posrank ${posRank}`);
        scores["Alltime"][header] = posRank;
        break;
      default:
        let split = header.split(" ");
        
        if(DEBUG) console.log(`Processing ${playerName} "Alltime" ${split[0]} stats...`);
        switch(split[1]){
          case "Points":
            points = allTimeScores[playerName][`${split[0]} Points`];
            if(DEBUG) console.log(`Updating ${playerName} "Alltime" ${split[0]} points ${points}`);
            scores["Alltime"][header] = points;
            break;
          case "Starts":
            starts = allTimeScores[playerName][`${split[0]} Starts`];
            if(DEBUG) console.log(`Updating ${playerName} "Alltime" ${split[0]} starts ${starts}`);
            scores["Alltime"][header] = starts;
            break;
          case "Avg":
            avg = allTimeScores[playerName][`${split[0]} Avg`];
            if(DEBUG) console.log(`Updating ${playerName} "Alltime" ${split[0]} avg ${avg}`);
            scores["Alltime"][header] = avg;
            break;
          case "Rank":
            rank = allTimeScores[playerName][`${split[0]} Rank`];
            if(DEBUG) console.log(`Updating ${playerName} "Alltime" ${split[0]} rank ${rank}`);
            scores["Alltime"][header] = rank;
            break;
          case "PosRank":
            posRank = allTimeScores[playerName][`${split[0]} PosRank`];
            if(DEBUG) console.log(`Updating ${playerName} "Alltime" ${split[0]} posrank ${posRank}`);
            scores["Alltime"][header] = posRank;
            break;
        }
        
    }
  }
  scores = LeagueofBrothersFunctions.sortObject(scores,"Year", "Year");

  return scores;
}
/**
 * adds scores from boxscore to the Player Scoring Sheet 
 *
 * @param {object} scores
 * @param {object} boxscore
 * @param {object} allTimeScores
 * @param {object} seasonScores
 * @param {string} awayHome
 * @return {object} returns modified scoring sheet
 */
function addPlayerScores(scores, boxscore, allTimeScores, seasonScores, awayHome){
  let year = boxscore["Finals"]["Year"];
  let playerName = boxscore["Entries"][awayHome]["Player Name"];

  if(DEBUG) console.log(`Processing ${year} Scores. Adding boxscore entries...`);
  
  let pos,points,starts,avg,posRank,rank;
  if(!scores[year]){
    if(DEBUG) console.log(`Year ${year} does not exist in score table! Adding new entry...`);
    scores[year] = {};
    let keys = Object.keys(scores["Alltime"]);
    for(let header of keys){
      switch(header){
        case "Year":
          if(DEBUG) console.log(`Adding ${year} year ${year}`);
          scores[year][header] = year;
          break;
        case "Points":
          points = boxscore["Entries"][awayHome][`Points`];
          if(DEBUG) console.log(`Adding ${year} points ${points}`);
          scores[year][header] = points;
          break;
        case "Starts":
          starts = 1;
          if(DEBUG) console.log(`Adding ${year} starts ${starts}`);
          scores[year][header] = starts;
          break;
        case "Avg":
          if(DEBUG) console.log(`Adding ${year} avg ${points}`);
          scores[year][header] = points;
          break;
        case "Rank":
          rank = allTimeScores[playerName][`${year} Rank`];
          if(DEBUG) console.log(`Updating ${year} rank ${rank}`);
          scores[year][header] = rank;
          break;
        case "PosRank":
          posRank = allTimeScores[playerName][`${year} PosRank`];
          if(DEBUG) console.log(`Updating ${year} posrank ${posRank}`);
          scores[year][header] = posRank;
          break;
        default:
          scores[year][header] = "";
          let split = header.split(" ");
          let homeAway = awayHome.indexOf("away") > -1 ? "Away Team" : "Home Team";
          let teamShort = teams[boxscore["Entries"][awayHome][homeAway]]["Short Code"]
          scores = addHeader(scores,teamShort);
          if(split[0] == teamShort){
            if(DEBUG) console.log(`Processing ${playerName} ${split[0]} stats...`);
            switch(split[1]){
              case "Points":
                points = boxscore["Entries"][awayHome][`Points`];
                if(DEBUG) console.log(`Adding ${playerName} ${year} ${split[0]} points ${points}`);
                scores[year][header] = points;
                break;
              case "Starts":
                starts = 1;
                if(DEBUG) console.log(`Adding ${playerName} ${year} ${split[0]} starts ${starts}`);
                scores[year][header] = starts;
                break;
              case "Avg":
                if(DEBUG) console.log(`Adding ${playerName} ${year} ${split[0]} avg ${points}`);
                scores[year][header] = points;
                break;
              case "Rank":
              case "PosRank":
                scores[year][header] = 0;
                break;
            }
          }
      }
    }
  } else {
    if(DEBUG) console.log(`Year ${year} exists in score table! Processing Results...`);
    for(let header of Object.keys(scores[year])){
      switch(header){
        case "Year":
          break;
        case "Points":
          points = allTimeScores[playerName][`${year} Points`];
          if(DEBUG) console.log(`Updating ${playerName} ${year} points ${points}`);
          scores[year][header] = points;
          break;
        case "Starts":
          starts = allTimeScores[playerName][`${year} Starts`];
          if(DEBUG) console.log(`Updating ${playerName} ${year} starts ${starts}`);
          scores[year][header] = starts;
          break;
        case "Avg":
          avg = allTimeScores[playerName][`${year} Avg`];
          if(DEBUG) console.log(`Updating ${playerName} ${year} avg ${avg}`);
          scores[year][header] = avg;
          break;
        case "Rank":
          rank = allTimeScores[playerName][`${year} Rank`];
          if(DEBUG) console.log(`Updating ${playerName} ${year} rank ${rank}`);
          scores[year][header] = rank;
          break;
        case "PosRank":
          posRank = allTimeScores[playerName][`${year} PosRank`];
          if(DEBUG) console.log(`Updating ${playerName} ${year} posrank ${posRank}`);
          scores[year][header] = posRank;
          break;
        default:
          let split = header.split(" ");
          let homeAway = awayHome.indexOf("away") > -1 ? "Away Team" : "Home Team";
          let teamShort = teams[boxscore["Entries"][awayHome][homeAway]]["Short Code"]
          scores = addHeader(scores,teamShort);
          if((split[0] == teamShort)){
            if(DEBUG) console.log(`Processing ${playerName} ${year} ${split[0]} stats...`);
            switch(split[1]){
              case "Points":
                points = seasonScores[playerName][`${split[0]} Points`];
                if(DEBUG) console.log(`Updating ${playerName} ${year} ${split[0]} points ${points}`);
                scores[year][header] = points;
                break;
              case "Starts":
                starts = seasonScores[playerName][`${split[0]} Starts`];
                if(DEBUG) console.log(`Updating ${playerName} ${year} ${split[0]} starts ${starts}`);
                scores[year][header] = starts;
                break;
              case "Avg":
                avg = seasonScores[playerName][`${split[0]} Avg`];
                if(DEBUG) console.log(`Updating ${playerName} ${year} ${split[0]} avg ${avg}`);
                scores[year][header] = avg;
                break;
              case "Rank":
                rank = seasonScores[playerName][`${split[0]} Rank`];
                if(DEBUG) console.log(`Updating ${playerName} ${year} ${split[0]} rank ${rank}`);
                scores[year][header] = rank;
                break;
              case "PosRank":
                posRank = seasonScores[playerName][`${split[0]} PosRank`];
                if(DEBUG) console.log(`Updating ${playerName} ${year} ${split[0]} posrank ${posRank}`);
                scores[year][header] = posRank;
                break;
            }
          }
      }
    }
  }
  if(DEBUG) console.log(`Processing Alltime Scores. Adding boxscore entries...`);
  for(let header of Object.keys(scores["Alltime"])){
    switch(header){
      case "Year":
        break;
      case "Points":
        points = allTimeScores[playerName][`Points`];
        if(DEBUG) console.log(`Updating ${playerName} points ${points}`);
        scores["Alltime"][header] = points;
        break;
      case "Starts":
        starts = allTimeScores[playerName][`Starts`];
        if(DEBUG) console.log(`Updating ${playerName} "Alltime" starts ${starts}`);
        scores["Alltime"][header] = starts;
        break;
      case "Avg":
        avg = allTimeScores[playerName][`Avg`];
        if(DEBUG) console.log(`Updating ${playerName} "Alltime" avg ${avg}`);
        scores["Alltime"][header] = avg;
        break;
      case "Rank":
        rank = allTimeScores[playerName][`Rank`];
        if(DEBUG) console.log(`Updating ${playerName} "Alltime" rank ${rank}`);
        scores["Alltime"][header] = rank;
        break;
      case "PosRank":
        posRank = allTimeScores[playerName][`PosRank`];
        if(DEBUG) console.log(`Updating ${playerName} "Alltime" posrank ${posRank}`);
        scores["Alltime"][header] = posRank;
        break;
      default:
        let split = header.split(" ");
        let homeAway = awayHome.indexOf("away") > -1 ? "Away Team" : "Home Team";
        let teamShort = teams[boxscore["Entries"][awayHome][homeAway]]["Short Code"]
        scores = addHeader(scores,teamShort);
        if((split[0] == teamShort)){
          if(DEBUG) console.log(`Processing ${playerName} "Alltime" ${split[0]} stats...`);
          switch(split[1]){
            case "Points":
              points = allTimeScores[playerName][`${split[0]} Points`];
              if(DEBUG) console.log(`Updating ${playerName} "Alltime" ${split[0]} points ${points}`);
              scores["Alltime"][header] = points;
              break;
            case "Starts":
              starts = allTimeScores[playerName][`${split[0]} Starts`];
              if(DEBUG) console.log(`Updating ${playerName} "Alltime" ${split[0]} starts ${starts}`);
              scores["Alltime"][header] = starts;
              break;
            case "Avg":
              avg = allTimeScores[playerName][`${split[0]} Avg`];
              if(DEBUG) console.log(`Updating ${playerName} "Alltime" ${split[0]} avg ${avg}`);
              scores["Alltime"][header] = avg;
              break;
            case "Rank":
              rank = allTimeScores[playerName][`${split[0]} Rank`];
              if(DEBUG) console.log(`Updating ${playerName} "Alltime" ${split[0]} rank ${rank}`);
              scores["Alltime"][header] = rank;
              break;
            case "PosRank":
              posRank = allTimeScores[playerName][`${split[0]} PosRank`];
              if(DEBUG) console.log(`Updating ${playerName} "Alltime" ${split[0]} posrank ${posRank}`);
              scores["Alltime"][header] = posRank;
              break;
          }
        }
    }
  }
  scores = LeagueofBrothersFunctions.sortObject(scores,"Year", "Year");

  return scores;
}
/**
 * update standings from boxscore to the Season Stats Sheet 
 *
 * @param {object} seasonStats
 * @param {object} boxscore
 * @return {object} returns modified stat sheet
 */
function updateSeasonStats(seasonStats, boxscore){
  let hfa = seasonStats["hfa"];
  let diva = {};
  let divateams = seasonStats["diva"] ? seasonStats["diva"].split('|') : "";
  let divaname = seasonStats["divaname"];
  for(let team of divateams){
    let teamName = teams[team]["Name"];
    diva[teamName] = {"name" :teamName};
    if(DEBUG) console.log(`${seasonStats["divaname"]} Division team: ${teamName}`);
  }

  let divb = {};
  let divbteams = seasonStats["divb"] ? seasonStats["divb"].split('|') : "";
  let divbname = seasonStats["divbname"];
  for(let team of divbteams){
    let teamName = teams[team]["Name"];
    divb[teamName] = {"name" :teamName};
    if(DEBUG) console.log(`${seasonStats["divbname"]} Division team: ${teamName}`);
  }
  let awayScore = boxscore["Finals"]["Away Team Score"];
  let homeScore = boxscore["Finals"]["Home Team Score"] - hfa;
  let awayTeam = boxscore["Finals"]["Away Team"];
  let homeTeam = boxscore["Finals"]["Home Team"];
 
  seasonStats["points"] = !isNaN(parseInt(seasonStats["points"])) ? parseInt(seasonStats["points"]) + awayScore + homeScore : awayScore + homeScore;
  if(DEBUG) console.log(`Updating Season Total Points: ${seasonStats["points"]}`); //Season Points
  if(DEBUG) console.log(`Updating ${awayTeam} Season Stats...`);
  seasonStats[`team${teams[awayTeam]["Short Code"]}pointsfor`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pointsfor`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pointsfor`]) + awayScore : awayScore;
  if(DEBUG) console.log(`Updating Season ${awayTeam} Points For: ${seasonStats[`team${teams[awayTeam]["Short Code"]}pointsfor`]}`); //Away Team Points For
  seasonStats[`team${teams[awayTeam]["Short Code"]}pointsagainst`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pointsagainst`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pointsagainst`]) + homeScore : homeScore;
  if(DEBUG) console.log(`Updating Season ${awayTeam} Points Against: ${seasonStats[`team${teams[awayTeam]["Short Code"]}pointsagainst`]}`); //Away Team Points Against
  seasonStats[`team${teams[awayTeam]["Short Code"]}pfvsteam${teams[homeTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pfvsteam${teams[homeTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pfvsteam${teams[homeTeam]["Short Code"]}`]) + awayScore : awayScore;
  if(DEBUG) console.log(`Updating Season ${awayTeam} Points Against vs. ${homeTeam}: ${seasonStats[`team${teams[awayTeam]["Short Code"]}pointsagainst`]}pfvsteam${teams[homeTeam]["Short Code"]}`); //Away Team Points Against vs Home Team
  if(didTeamWin(awayTeam, boxscore)){ //if away team wins
    seasonStats[`team${teams[awayTeam]["Short Code"]}wins`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}wins`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}wins`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${awayTeam} Wins: ${seasonStats[`team${teams[awayTeam]["Short Code"]}wins`]}`); //Away Team wins
    seasonStats[`team${teams[awayTeam]["Short Code"]}awaywins`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}awaywins`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}awaywins`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${awayTeam} Road Wins: ${seasonStats[`team${teams[awayTeam]["Short Code"]}awaywins`]}`); //Away Team wins on the Road
    seasonStats[`team${teams[awayTeam]["Short Code"]}winsvsteam${teams[homeTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}winsvsteam${teams[homeTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}winsvsteam${teams[homeTeam]["Short Code"]}`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${awayTeam} Wins vs ${homeTeam}: ${seasonStats[`team${teams[awayTeam]["Short Code"]}winsvsteam${teams[homeTeam]["Short Code"]}`]}`); //Away Team wins vs Home Team
  } else { //if away team loses
    seasonStats[`team${teams[awayTeam]["Short Code"]}losses`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}losses`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}losses`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${awayTeam} Losses: ${seasonStats[`team${teams[awayTeam]["Short Code"]}losses`]}`); //Away Team losses
    seasonStats[`team${teams[awayTeam]["Short Code"]}awaylosses`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}awaylosses`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}awaylosses`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${awayTeam} Road Losses: ${seasonStats[`team${teams[awayTeam]["Short Code"]}awaylosses`]}`); //Away Team losses on the road
    seasonStats[`team${teams[awayTeam]["Short Code"]}lossesvsteam${teams[homeTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}lossesvsteam${teams[homeTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}lossesvsteam${teams[homeTeam]["Short Code"]}`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${awayTeam} Losses vs ${homeTeam}: ${seasonStats[`team${teams[awayTeam]["Short Code"]}lossesvsteam${teams[homeTeam]["Short Code"]}`]}`); //Away Team losses vs Home Team
  }
  if(diva[awayTeam]){ //if away team is in division A
    seasonStats["divapoints"] = !isNaN(parseInt(seasonStats["divapoints"])) ? parseInt(seasonStats["divapoints"]) + awayScore : awayScore;
    if(DEBUG) console.log(`Updating Season Total ${divaname} Points: ${seasonStats["divapoints"]}`); //division points
    if(didTeamWin(awayTeam, boxscore)){ //if away team is in division A and away team wins
      seasonStats["divawins"] = !isNaN(parseInt(seasonStats["divawins"])) ? parseInt(seasonStats["divawins"]) + 1 : 1;
      if(DEBUG) console.log(`Updating Season ${divaname} Wins: ${seasonStats["divawins"]}`); //division wins
      if(divb[homeTeam]){ //if opponent is in opposite division
        seasonStats["divawinsvsdivb"] = !isNaN(parseInt(seasonStats["divawinsvsdivb"])) ? parseInt(seasonStats["divawinsvsdivb"]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${divaname} Wins vs ${divbname}: ${seasonStats["divawinsvsdivb"]}`); //wins vs other division
      } else {//oppenent is in same division
        seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${awayTeam} Division Wins: ${seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`]}`); //Away Team wins vs division
      }
    } else { //if away team loses game
      seasonStats["divalosses"] = !isNaN(parseInt(seasonStats["divalosses"])) ? parseInt(seasonStats["divalosses"]) + 1 : 1;
      if(DEBUG) console.log(`Updating Season ${divaname} Losses: ${seasonStats["divalosses"]}`); //division losses
      if(divb[homeTeam]){ //if opponent is in division B
        seasonStats["divalossesvsdivb"] = !isNaN(parseInt(seasonStats["divalossesvsdivb"])) ? parseInt(seasonStats["divalossesvsdivb"]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${divaname} Losses vs ${divbname}: ${seasonStats["divalossesvsdivb"]}`); //losses vs other division
      } else {//oppenent is in same division
        seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${awayTeam} Division Losses: ${seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`]}`); //Away Team losses vs division
      }
    }
  } else if(divb[awayTeam]){ //if away team is in division B
    seasonStats["divbpoints"] = !isNaN(parseInt(seasonStats["divbpoints"])) ? parseInt(seasonStats["divbpoints"]) + awayScore : awayScore;
    if(DEBUG) console.log(`Updating Season Total ${divbname} Points: ${seasonStats["divbpoints"]}`); //division points
    if(didTeamWin(awayTeam, boxscore)){ //if away team is in division B and away team wins
      seasonStats["divbwins"] = !isNaN(parseInt(seasonStats["divbwins"])) ? parseInt(seasonStats["divbwins"]) + 1 : 1;
      if(DEBUG) console.log(`Updating Season ${divbname} Wins: ${seasonStats["divbwins"]}`); //division wins
      if(divb[homeTeam]){ //if opponent is in division
        seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${awayTeam} Division Wins: ${seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`]}`); //Away Team wins vs division
      }
    } else {
      seasonStats["divblosses"] = !isNaN(parseInt(seasonStats["divblosses"])) ? parseInt(seasonStats["divblosses"]) + 1 : 1;
      if(DEBUG) console.log(`Updating Season ${divbname} Losses: ${seasonStats["divblosses"]}`); //division losses
      if(divb[homeTeam]){ //if opponent is in division
        seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${awayTeam} Division Losses: ${seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`]}`); //Away Team losses vs division
      }
    }
  }
  if(DEBUG) console.log(`Updating ${homeTeam} Season Stats...`);
  seasonStats[`team${teams[homeTeam]["Short Code"]}pointsfor`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pointsfor`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pointsfor`]) + homeScore : homeScore;
  if(DEBUG) console.log(`Updating Season ${homeTeam} Points For: ${seasonStats[`team${teams[homeTeam]["Short Code"]}pointsfor`]}`); //home Team Points For
  seasonStats[`team${teams[homeTeam]["Short Code"]}pointsagainst`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pointsagainst`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pointsagainst`]) + awayScore : awayScore;
  if(DEBUG) console.log(`Updating Season ${homeTeam} Points Against: ${seasonStats[`team${teams[homeTeam]["Short Code"]}pointsagainst`]}`); //home Team Points Against
  seasonStats[`team${teams[homeTeam]["Short Code"]}pfvsteam${teams[awayTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pfvsteam${teams[awayTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pfvsteam${teams[awayTeam]["Short Code"]}`]) + homeScore : homeScore;
  if(DEBUG) console.log(`Updating Season ${homeTeam} Points Against vs. ${awayTeam}: ${seasonStats[`team${teams[homeTeam]["Short Code"]}pointsagainst`]}pfvsteam${teams[awayTeam]["Short Code"]}`); //home Team Points Against vs away Team
  if(didTeamWin(homeTeam, boxscore)){ //if home team wins
    seasonStats[`team${teams[homeTeam]["Short Code"]}wins`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}wins`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}wins`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${homeTeam} Wins: ${seasonStats[`team${teams[homeTeam]["Short Code"]}wins`]}`); //home Team wins
    seasonStats[`team${teams[homeTeam]["Short Code"]}homewins`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}homewins`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}homewins`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${homeTeam} Home Wins: ${seasonStats[`team${teams[homeTeam]["Short Code"]}homewins`]}`); //home Team wins at Home
    seasonStats[`team${teams[homeTeam]["Short Code"]}winsvsteam${teams[awayTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}winsvsteam${teams[awayTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}winsvsteam${teams[awayTeam]["Short Code"]}`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${homeTeam} Wins vs ${awayTeam}: ${seasonStats[`team${teams[homeTeam]["Short Code"]}winsvsteam${teams[awayTeam]["Short Code"]}`]}`); //home Team wins vs away Team
  } else { //if home team loses
    seasonStats[`team${teams[homeTeam]["Short Code"]}losses`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}losses`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}losses`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${homeTeam} Losses: ${seasonStats[`team${teams[homeTeam]["Short Code"]}losses`]}`); //home Team losses
    seasonStats[`team${teams[homeTeam]["Short Code"]}homelosses`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}homelosses`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}homelosses`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${homeTeam} Home Losses: ${seasonStats[`team${teams[homeTeam]["Short Code"]}homelosses`]}`); //home Team losses at Home
    seasonStats[`team${teams[homeTeam]["Short Code"]}lossesvsteam${teams[awayTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}lossesvsteam${teams[awayTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}lossesvsteam${teams[awayTeam]["Short Code"]}`]) + 1 : 1;
    if(DEBUG) console.log(`Updating Season ${homeTeam} Losses vs ${awayTeam}: ${seasonStats[`team${teams[homeTeam]["Short Code"]}lossesvsteam${teams[awayTeam]["Short Code"]}`]}`); //home Team losses vs away Team
  }
  if(diva[homeTeam]){ //if home team is in division A
    seasonStats["divapoints"] = !isNaN(parseInt(seasonStats["divapoints"])) ? parseInt(seasonStats["divapoints"]) + homeScore : homeScore;
    if(DEBUG) console.log(`Updating Season Total ${divaname} Points: ${seasonStats["divapoints"]}`); //division points
    if(didTeamWin(homeTeam, boxscore)){ //if home team is in division A and home team wins
      seasonStats["divawins"] = !isNaN(parseInt(seasonStats["divawins"])) ? parseInt(seasonStats["divawins"]) + 1 : 1;
      if(DEBUG) console.log(`Updating Season ${divaname} Wins: ${seasonStats["divawins"]}`); //division wins
      if(divb[awayTeam]){ //if opponent is in opposite division
        seasonStats["divawinsvsdivb"] = !isNaN(parseInt(seasonStats["divawinsvsdivb"])) ? parseInt(seasonStats["divawinsvsdivb"]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${divaname} Wins vs ${divbname}: ${seasonStats["divawinsvsdivb"]}`); //wins vs other division
      } else {//oppenent is in same division
        seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${homeTeam} Division Wins: ${seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`]}`); //home Team wins vs division
      }
    } else { //if home team loses game
      seasonStats["divalosses"] = !isNaN(parseInt(seasonStats["divalosses"])) ? parseInt(seasonStats["divalosses"]) + 1 : 1;
      if(DEBUG) console.log(`Updating Season ${divaname} Losses: ${seasonStats["divalosses"]}`); //division losses
      if(divb[awayTeam]){ //if opponent is in division B
        seasonStats["divalossesvsdivb"] = !isNaN(parseInt(seasonStats["divalossesvsdivb"])) ? parseInt(seasonStats["divalossesvsdivb"]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${divaname} Losses vs ${divbname}: ${seasonStats["divalossesvsdivb"]}`); //losses vs other division
      } else {//oppenent is in same division
        seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${homeTeam} Division Losses: ${seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`]}`); //home Team losses vs division
      }
    }
  } else if(divb[homeTeam]){ //if home team is in division B
    seasonStats["divbpoints"] = !isNaN(parseInt(seasonStats["divbpoints"])) ? parseInt(seasonStats["divbpoints"]) + homeScore : homeScore;
    if(DEBUG) console.log(`Updating Season Total ${divbname} Points: ${seasonStats["divbpoints"]}`); //division points
    if(didTeamWin(homeTeam, boxscore)){ //if home team is in division B and home team wins
      seasonStats["divbwins"] = !isNaN(parseInt(seasonStats["divbwins"])) ? parseInt(seasonStats["divbwins"]) + 1 : 1;
      if(DEBUG) console.log(`Updating Season ${divbname} Wins: ${seasonStats["divbwins"]}`); //division wins
      if(divb[awayTeam]){ //if opponent is in division
        seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${homeTeam} Division Wins: ${seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`]}`); //home Team wins vs division
      }
    } else {
      seasonStats["divblosses"] = !isNaN(parseInt(seasonStats["divblosses"])) ? parseInt(seasonStats["divblosses"]) + 1 : 1;
      if(DEBUG) console.log(`Updating Season ${divbname} Losses: ${seasonStats["divblosses"]}`); //division losses
      if(divb[awayTeam]){ //if opponent is in division
        seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`]) + 1 : 1;
        if(DEBUG) console.log(`Updating Season ${homeTeam} Division Losses: ${seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`]}`); //home Team losses vs division
      }
    }
  }
  
  seasonStats = LeagueofBrothersFunctions.determineStandings(seasonStats,teams);

  return seasonStats;

}
/**
 * update team stats from boxscore to the team Stats Sheet 
 *
 * @param {object} teamStats
 * @param {object} boxscore
 * @param {string} awayHome
 * @return {object} returns modified stat sheet
 */
function updateTeamStats(teamStats, boxscore, awayHome){
  let hfa = seasons[boxscore["Finals"]["Year"]]["HFA"];
  let pointsfor = awayHome == "Home Team" ? boxscore["Finals"][`${awayHome} Score`] - hfa : boxscore["Finals"][`${awayHome} Score`];
  let pointsagainst = awayHome == "Away Team" ? boxscore["Finals"][`Home Team Score`] - hfa : boxscore["Finals"][`Away Team Score`];
  teamStats["pointsfor"] = !isNaN(parseInt(teamStats["pointsfor"])) ? parseInt(teamStats["pointsfor"]) + pointsfor : pointsfor;
  if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${teamStats["pointsfor"]} points for`);
  teamStats["pointsagainst"] = !isNaN(parseInt(teamStats["pointsagainst"])) ? parseInt(teamStats["pointsagainst"]) + pointsagainst : pointsagainst;
  if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${teamStats["pointsagainst"]} points against`);
  if(didTeamWin(boxscore["Finals"][awayHome], boxscore)){
    teamStats["wins"] = !isNaN(parseInt(teamStats["wins"])) ? parseInt(teamStats["wins"]) + 1 : 1;
    if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${teamStats["wins"]} wins`);
  } else {
    teamStats["losses"] = !isNaN(parseInt(teamStats["losses"])) ? parseInt(teamStats["losses"]) + 1 : 1;
    if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${teamStats["losses"]} losses`);
  }

  return teamStats;
}
/**
 * update player stats from the list of changed players to the player Stats Sheet 
 *
 * @param {object} playerStats
 * @param {object} boxscore
 * @param {string} awayHome
 * @return {object} returns modified stat sheet
 */
function updateExtraPlayerStats(playerStats, allTimeScores){
  let playerName = playerStats["name"];
  playerStats["rank"] = allTimeScores[playerName]["Rank"];
  if(DEBUG) console.log(`Updating ${playerName} rank: ${playerStats["rank"]}`);
  playerStats["posrank"] = allTimeScores[playerName]["PosRank"];
  if(DEBUG) console.log(`Updating ${playerName} posrank: ${playerStats["posrank"]}`);
  
  return playerStats;
}
/**
 * update player stats from boxscore to the player Stats Sheet 
 *
 * @param {object} playerStats
 * @param {object} boxscore
 * @param {string} awayHome
 * @return {object} returns modified stat sheet
 */
function updatePlayerStats(playerStats, boxscore, allTimeScores, awayHome){
  let playerName = playerStats["name"];
  playerStats["points"] = allTimeScores[playerName]["Points"];
  if(DEBUG) console.log(`Updating ${playerName} points: ${playerStats["points"]}`);
  playerStats["rank"] = allTimeScores[playerName]["Rank"];
  if(DEBUG) console.log(`Updating ${playerName} rank: ${playerStats["rank"]}`);
  playerStats["posrank"] = allTimeScores[playerName]["PosRank"];
  if(DEBUG) console.log(`Updating ${playerName} posrank: ${playerStats["posrank"]}`);
  if(awayHome.indexOf("away") > -1){
    if(didTeamWin(boxscore["Finals"]["Away Team"], boxscore)){
      playerStats["wins"] = !isNaN(parseInt(playerStats["wins"])) ? parseInt(playerStats["wins"]) + 1 : 1;
      if(DEBUG) console.log(`Updating ${playerName} wins: ${playerStats["wins"]}`);
    } else {
      playerStats["losses"] = !isNaN(parseInt(playerStats["losses"])) ? parseInt(playerStats["losses"]) + 1 : 1;
      if(DEBUG) console.log(`Updating ${playerName} losses: ${playerStats["losses"]}`);
    }
    playerStats["teams"] = LeagueofBrothersFunctions.mergeString(boxscore["Finals"]["Away Team"],playerStats["teams"]);
    if(DEBUG) console.log(`Updating ${playerName} teams: ${playerStats["teams"]}`);
  } else {
    if(didTeamWin(boxscore["Finals"]["Home Team"], boxscore)){
      playerStats["wins"] = !isNaN(parseInt(playerStats["wins"])) ? parseInt(playerStats["wins"]) + 1 : 1;
      if(DEBUG) console.log(`Updating ${playerName} wins: ${playerStats["wins"]}`);
    } else {
      playerStats["losses"] = !isNaN(parseInt(playerStats["losses"])) ? parseInt(playerStats["losses"]) + 1 : 1;
      if(DEBUG) console.log(`Updating ${playerName} losses: ${playerStats["losses"]}`);
    }
    playerStats["teams"] = LeagueofBrothersFunctions.mergeString(boxscore["Finals"]["Home Team"],playerStats["teams"]);
    if(DEBUG) console.log(`Updating ${playerName} teams: ${playerStats["teams"]}`);
  }
  let flag = isNaN(parseInt(playerStats["hiscore"])) || parseInt(playerStats["hiscore"]) < boxscore["Entries"][awayHome]["Points"];
  let ahFlag = awayHome.indexOf("away") > - 1 ? true : false;
  playerStats["hiscore"] = flag ? boxscore["Entries"][awayHome]["Points"] : playerStats["hiscore"];
  if(DEBUG) console.log(`Updating ${playerName} hiscore: ${playerStats["hiscore"]}`);
  playerStats["hiweek"] = flag ? boxscore["Finals"]["Week"] : playerStats["hiweek"];
  if(DEBUG) console.log(`Updating ${playerName} hiweek: ${playerStats["hiweek"]}`);
  playerStats["hiyear"] = flag ? boxscore["Finals"]["Year"] : playerStats["hiyear"];
  if(DEBUG) console.log(`Updating ${playerName} hiyear: ${playerStats["hiyear"]}`);
  playerStats["hiawayteam"] = flag ? boxscore["Finals"]["Away Team"] : playerStats["hiawayteam"];
  if(DEBUG) console.log(`Updating ${playerName} hiawayteam: ${playerStats["hiawayteam"]}`);
  playerStats["hihometeam"] = flag ? boxscore["Finals"]["Home Team"] : playerStats["hihometeam"];
  if(DEBUG) console.log(`Updating ${playerName} hihometeam: ${playerStats["hihometeam"]}`);
  playerStats["hiawayhome"] = flag ? ahFlag : playerStats["hiawayhome"];
  if(DEBUG) console.log(`Updating ${playerName} hiawayhome: ${playerStats["hiawayhome"]}`);
  flag = isNaN(parseInt(playerStats["loscore"])) || boxscore["Entries"][awayHome]["Points"] < parseInt(playerStats["loscore"]);
  playerStats["loscore"] = flag ? boxscore["Entries"][awayHome]["Points"] : playerStats["loscore"];
  if(DEBUG) console.log(`Updating ${playerName} loscore: ${playerStats["loscore"]}`);
  playerStats["loweek"] = flag ? boxscore["Finals"]["Week"] : playerStats["loweek"];
  if(DEBUG) console.log(`Updating ${playerName} loweek: ${playerStats["loweek"]}`);
  playerStats["loyear"] = flag ? boxscore["Finals"]["Year"] : playerStats["loyear"];
  if(DEBUG) console.log(`Updating ${playerName} loyear: ${playerStats["loyear"]}`);
  playerStats["loawayteam"] = flag ? boxscore["Finals"]["Away Team"] : playerStats["loawayteam"];
  if(DEBUG) console.log(`Updating ${playerName} loawayteam: ${playerStats["loawayteam"]}`);
  playerStats["lohometeam"] = flag ? boxscore["Finals"]["Home Team"] : playerStats["lohometeam"];
  if(DEBUG) console.log(`Updating ${playerName} lohometeam: ${playerStats["lohometeam"]}`);
  playerStats["loawayhome"] = flag ? ahFlag : playerStats["loawayhome"];
  if(DEBUG) console.log(`Updating ${playerName} loawayhome: ${playerStats["loawayhome"]}`);
  flag = isNaN(parseInt(playerStats["firstscore"])) || LeagueofBrothersFunctions.compareDates(boxscore["Finals"]["Week"],boxscore["Finals"]["Year"],playerStats["firstweek"],playerStats["firstyear"]);
  playerStats["firstscore"] = flag ? boxscore["Entries"][awayHome]["Points"] : playerStats["firstscore"];
  if(DEBUG) console.log(`Updating ${playerName} firstscore: ${playerStats["firstscore"]}`);
  playerStats["firstweek"] = flag ? boxscore["Finals"]["Week"] : playerStats["firstweek"];
  if(DEBUG) console.log(`Updating ${playerName} firstweek: ${playerStats["firstweek"]}`);
  playerStats["firstyear"] = flag ? boxscore["Finals"]["Year"] : playerStats["firstyear"];
  if(DEBUG) console.log(`Updating ${playerName} firstyear: ${playerStats["firstyear"]}`);
  playerStats["firstawayteam"] = flag ? boxscore["Finals"]["Away Team"] : playerStats["firstawayteam"];
  if(DEBUG) console.log(`Updating ${playerName} firstawayteam: ${playerStats["firstawayteam"]}`);
  playerStats["firsthometeam"] = flag ? boxscore["Finals"]["Home Team"] : playerStats["firsthometeam"];
  if(DEBUG) console.log(`Updating ${playerName} hihometeam: ${playerStats["firsthometeam"]}`);
  playerStats["firstawayhome"] = flag ? ahFlag : playerStats["firstawayhome"];
  if(DEBUG) console.log(`Updating ${playerName} firstawayhome: ${playerStats["firstawayhome"]}`);
  
  return playerStats;
}
/**
 * update owner stats from boxscore to the owner Stats Sheet 
 *
 * @param {object} scores
 * @param {object} boxscore
 * @param {string} awayHome
 * @return {object} returns modified stat sheet
 */
function updateOwnerStats(stats, boxscore, awayHome){
  let hfa = seasons[boxscore["Finals"]["Year"]]["HFA"];
  let pointsfor = awayHome == "Home Team" ? boxscore["Finals"][`${awayHome} Score`] - hfa : boxscore["Finals"][`${awayHome} Score`];
  let pointsagainst = awayHome == "Away Team" ? boxscore["Finals"][`Home Team Score`] - hfa : boxscore["Finals"][`Away Team Score`];
  stats["pointsfor"] = !isNaN(parseInt(stats["pointsfor"])) ? parseInt(stats["pointsfor"]) + pointsfor : pointsfor;
  if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${stats["pointsfor"]} points for`);
  stats["pointsagainst"] = !isNaN(parseInt(stats["pointsagainst"])) ? parseInt(stats["pointsagainst"]) + pointsagainst : pointsagainst;
  if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${stats["pointsagainst"]} points against`);
  if(didTeamWin(boxscore["Finals"][awayHome], boxscore)){
    stats["wins"] = !isNaN(parseInt(stats["wins"])) ? parseInt(stats["wins"]) + 1 : 1;
    if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${stats["wins"]} wins`);
  } else {
    stats["losses"] = !isNaN(parseInt(stats["losses"])) ? parseInt(stats["losses"]) + 1 : 1;
    if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${stats["losses"]} losses`);
  }

  return stats;
}
/**
 * removes scores from old boxscore to All Time Scoring Sheet 
 *
 * @param {object} scores
 * @param {object} boxscore
 * @return {object} returns modified scoring sheet
 */
function removeAllTimeScores(scores, boxscore){
  let year = boxscore["Finals"]["Year"];
  let keys = Object.keys(boxscore["Entries"]);
  
  if(DEBUG) console.log(`Processing Scores. Adding boxscore entries...`);
  for(let slot of keys){
    let playerName = boxscore["Entries"][slot][`Player Name`];
    let pos,points,starts,avg;
    if(DEBUG) console.log(`Player ${playerName} exists in score table! Processing Results...`);
    for(let header of Object.keys(scores[playerName])){
      switch(header){
        case "POS":
        case "Name":
          break;
        case "Points":
          points = !isNaN(parseInt(scores[playerName][`Points`])) ? parseInt(scores[playerName][`Points`]) - boxscore["Entries"][slot][`Points`]: boxscore["Entries"][slot][`Points`];
          if(DEBUG) console.log(`Updating ${playerName} points ${points}`);
          scores[playerName][header] = points;
          break;
        case "Starts":
          starts = !isNaN(parseInt(scores[playerName][`Starts`])) ? parseInt(scores[playerName][`Starts`]) - 1 : "";
          if(DEBUG) console.log(`Updating ${playerName} starts ${starts}`);
          scores[playerName][header] = starts ? starts : "";
          break;
        case "Avg":
          avg = points / starts;
          if(DEBUG) console.log(`Updating ${playerName} avg ${avg}`);
          scores[playerName][header] = starts ? avg.toFixed(2) : "";
          break;
        case "Rank":
        case "PosRank":
          break;
        default:
          let split = header.split(" ");
          let homeAway = slot.indexOf("away") > -1 ? "Away Team" : "Home Team";
          if((split[0] == teams[boxscore["Entries"][slot][homeAway]]["Short Code"]) || (split[0] == year)){
            if(DEBUG) console.log(`Processing ${playerName} ${split[0]} stats...`);
            switch(split[1]){
              case "Points":
                points = !isNaN(parseInt(scores[playerName][`${split[0]} Points`])) ? parseInt(scores[playerName][`${split[0]} Points`]) - boxscore["Entries"][slot][`Points`] : boxscore["Entries"][slot][`Points`];
                if(DEBUG) console.log(`Updating ${playerName} ${split[0]} points ${points}`);
                scores[playerName][header] = points;
                break;
              case "Starts":
                starts = !isNaN(parseInt(scores[playerName][`${split[0]} Starts`])) ? parseInt(scores[playerName][`${split[0]} Starts`]) - 1 : "";
                if(DEBUG) console.log(`Updating ${playerName} ${split[0]} starts ${starts}`);
                scores[playerName][header] = starts ? starts : "";
                break;
              case "Avg":
                avg = points / starts;
                if(DEBUG) console.log(`Updating ${playerName} ${split[0]} avg ${avg}`);
                scores[playerName][header] = starts ? avg.toFixed(2) : "";
                break;
              case "Rank":
              case "PosRank":
                break;
            }
          }
      }
    }
    
  }
  if(DEBUG) console.log(`Processing Scores. Ranking Players by All time Score...`);
  scores = rankPlayers(scores); //rank players for all teams
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${teams[boxscore["Finals"]["Away Team"]]["Short Code"]} Score...`);
  scores = rankPlayers(scores,teams[boxscore["Finals"]["Away Team"]]["Short Code"]); //rank players for away team
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${teams[boxscore["Finals"]["Home Team"]]["Short Code"]} Score...`);
  scores = rankPlayers(scores,teams[boxscore["Finals"]["Home Team"]]["Short Code"]); //rank players for home team
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${year} Score...`);
  scores = rankPlayers(scores,year); //rank players for season

  scores = LeagueofBrothersFunctions.sortObject(scores,"Points", "Name");

  return scores;
}
/**
 * removes scores from old boxscore to the Season Scoring Sheet 
 *
 * @param {object} scores
 * @param {object} boxscore
 * @param {object} allTimeScores
 * @return {object} returns modified scoring sheet
 */
function removeSeasonScores(scores, boxscore, allTimeScores){
  let year = boxscore["Finals"]["Year"];
  let keys = Object.keys(boxscore["Entries"]);
  
  if(DEBUG) console.log(`Processing Scores. Adding boxscore entries...`);
  for(let slot of keys){
    let playerName = boxscore["Entries"][slot][`Player Name`];
    let pos,points,starts,avg,posRank,rank;
    
    if(DEBUG) console.log(`Player ${playerName} exists in score table! Processing Results...`);
    for(let header of Object.keys(scores[playerName])){
      switch(header){
        case "POS":
        case "Name":
          break;
        case "Points":
          points = allTimeScores[playerName][`${year} Points`];
          if(DEBUG) console.log(`Updating ${playerName} points ${points}`);
          scores[playerName][header] = points;
          break;
        case "Starts":
          starts = allTimeScores[playerName][`${year} Starts`];
          if(DEBUG) console.log(`Updating ${playerName} starts ${starts}`);
          scores[playerName][header] = starts;
          break;
        case "Avg":
          avg = allTimeScores[playerName][`${year} Avg`];
          if(DEBUG) console.log(`Updating ${playerName} avg ${avg}`);
          scores[playerName][header] = avg;
          break;
        case "Rank":
          rank = allTimeScores[playerName][`${year} Rank`];
          if(DEBUG) console.log(`Updating ${playerName} rank ${rank}`);
          scores[playerName][header] = rank;
          break;
        case "PosRank":
          posRank = allTimeScores[playerName][`${year} PosRank`];
          if(DEBUG) console.log(`Updating ${playerName} posrank ${posRank}`);
          scores[playerName][header] = posRank;
          break;
        default:
          let split = header.split(" ");
          let homeAway = slot.indexOf("away") > -1 ? "Away Team" : "Home Team";
          if((split[0] == teams[boxscore["Entries"][slot][homeAway]]["Short Code"])){
            if(DEBUG) console.log(`Processing ${playerName} ${split[0]} stats...`);
            switch(split[1]){
              case "Points":
                points = !isNaN(parseInt(scores[playerName][`${split[0]} Points`])) ? parseInt(scores[playerName][`${split[0]} Points`]) - boxscore["Entries"][slot][`Points`] : "";
                if(DEBUG) console.log(`Updating ${playerName} ${split[0]} points ${points}`);
                scores[playerName][header] = points;
                break;
              case "Starts":
                starts = !isNaN(parseInt(scores[playerName][`${split[0]} Starts`])) ? parseInt(scores[playerName][`${split[0]} Starts`]) - 1 : "";
                if(DEBUG) console.log(`Updating ${playerName} ${split[0]} starts ${starts}`);
                scores[playerName][header] = starts;
                break;
              case "Avg":
                avg = !isNaN(parseInt(scores[playerName][`${split[0]} Starts`])) ? points / starts : "";
                if(DEBUG) console.log(`Updating ${playerName} ${split[0]} avg ${avg}`);
                scores[playerName][header] = !isNaN(parseInt(scores[playerName][`${split[0]} Starts`])) ? avg.toFixed(2) : "";
                break;
              case "Rank":
              case "PosRank":
                break;
            }
          }
      }
    }
    
  }
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${teams[boxscore["Finals"]["Away Team"]]["Short Code"]} Score...`);
  scores = rankPlayers(scores,teams[boxscore["Finals"]["Away Team"]]["Short Code"], "Player Name"); //rank players for away team
  if(DEBUG) console.log(`Processing Scores. Ranking Players by ${teams[boxscore["Finals"]["Home Team"]]["Short Code"]} Score...`);
  scores = rankPlayers(scores,teams[boxscore["Finals"]["Home Team"]]["Short Code"], "Player Name"); //rank players for home team

  scores = LeagueofBrothersFunctions.sortObject(scores,"Points", "Player Name");

  return scores;
}
/**
 * undos scores from old boxscore and update standings to the Season Stats Sheet 
 *
 * @param {object} seasonStats
 * @param {object} boxscore
 * @return {object} returns modified stat sheet
 */
function removeSeasonStats(seasonStats, boxscore){
  let hfa = seasonStats["hfa"];
  let diva = {};
  let divaname = seasonStats["divaname"];
  for(let team of seasonStats["diva"].split('|')){
    let teamName = teams[team]["Name"];
    diva[teamName] = {"name" :teamName};
    if(DEBUG) console.log(`${seasonStats["divaname"]} Division team: ${teamName}`);
  }

  let divb = {};
  let divbname = seasonStats["divbname"];
  for(let team of seasonStats["divb"].split('|')){
    let teamName = teams[team]["Name"];
    divb[teamName] = {"name" :teamName};
    if(DEBUG) console.log(`${seasonStats["divbname"]} Division team: ${teamName}`);
  }
  let awayScore = boxscore["Finals"]["Away Team Score"];
  let homeScore = boxscore["Finals"]["Home Team Score"] - hfa;
  let awayTeam = boxscore["Finals"]["Away Team"];
  let homeTeam = boxscore["Finals"]["Home Team"];
 
  seasonStats["points"] = !isNaN(parseInt(seasonStats["points"])) ? parseInt(seasonStats["points"]) - awayScore - homeScore : "";
  if(DEBUG) console.log(`Updating Season Total Points: ${seasonStats["points"]}`); //Season Points
  if(DEBUG) console.log(`Updating ${awayTeam} Season Stats...`);
  seasonStats[`team${teams[awayTeam]["Short Code"]}pointsfor`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pointsfor`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pointsfor`]) - awayScore : "";
  if(DEBUG) console.log(`Updating Season ${awayTeam} Points For: ${seasonStats[`team${teams[awayTeam]["Short Code"]}pointsfor`]}`); //Away Team Points For
  seasonStats[`team${teams[awayTeam]["Short Code"]}pointsagainst`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pointsagainst`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pointsagainst`]) - homeScore : "";
  if(DEBUG) console.log(`Updating Season ${awayTeam} Points Against: ${seasonStats[`team${teams[awayTeam]["Short Code"]}pointsagainst`]}`); //Away Team Points Against
  seasonStats[`team${teams[awayTeam]["Short Code"]}pfvsteam${teams[homeTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pfvsteam${teams[homeTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}pfvsteam${teams[homeTeam]["Short Code"]}`]) - awayScore : "";
  if(DEBUG) console.log(`Updating Season ${awayTeam} Points Against vs. ${homeTeam}: ${seasonStats[`team${teams[awayTeam]["Short Code"]}pointsagainst`]}pfvsteam${teams[homeTeam]["Short Code"]}`); //Away Team Points Against vs Home Team
  if(didTeamWin(awayTeam, boxscore)){ //if away team wins
    seasonStats[`team${teams[awayTeam]["Short Code"]}wins`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}wins`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}wins`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${awayTeam} Wins: ${seasonStats[`team${teams[awayTeam]["Short Code"]}wins`]}`); //Away Team wins
    seasonStats[`team${teams[awayTeam]["Short Code"]}awaywins`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}awaywins`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}awaywins`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${awayTeam} Road Wins: ${seasonStats[`team${teams[awayTeam]["Short Code"]}awaywins`]}`); //Away Team wins on the Road
    seasonStats[`team${teams[awayTeam]["Short Code"]}winsvsteam${teams[homeTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}winsvsteam${teams[homeTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}winsvsteam${teams[homeTeam]["Short Code"]}`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${awayTeam} Wins vs ${homeTeam}: ${seasonStats[`team${teams[awayTeam]["Short Code"]}winsvsteam${teams[homeTeam]["Short Code"]}`]}`); //Away Team wins vs Home Team
  } else { //if away team loses
    seasonStats[`team${teams[awayTeam]["Short Code"]}losses`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}losses`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}losses`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${awayTeam} Losses: ${seasonStats[`team${teams[awayTeam]["Short Code"]}losses`]}`); //Away Team losses
    seasonStats[`team${teams[awayTeam]["Short Code"]}awaylosses`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}awaylosses`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}awaylosses`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${awayTeam} Road Losses: ${seasonStats[`team${teams[awayTeam]["Short Code"]}awaylosses`]}`); //Away Team losses on the road
    seasonStats[`team${teams[awayTeam]["Short Code"]}lossesvsteam${teams[homeTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}lossesvsteam${teams[homeTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}lossesvsteam${teams[homeTeam]["Short Code"]}`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${awayTeam} Losses vs ${homeTeam}: ${seasonStats[`team${teams[awayTeam]["Short Code"]}lossesvsteam${teams[homeTeam]["Short Code"]}`]}`); //Away Team losses vs Home Team
  }
  if(diva[awayTeam]){ //if away team is in division A
    seasonStats["divapoints"] = !isNaN(parseInt(seasonStats["divapoints"])) ? parseInt(seasonStats["divapoints"]) - awayScore : "";
    if(DEBUG) console.log(`Updating Season Total ${divaname} Points: ${seasonStats["divapoints"]}`); //division points
    if(didTeamWin(awayTeam, boxscore)){ //if away team is in division A and away team wins
      seasonStats["divawins"] = !isNaN(parseInt(seasonStats["divawins"])) ? parseInt(seasonStats["divawins"]) - 1 : "";
      if(DEBUG) console.log(`Updating Season ${divaname} Wins: ${seasonStats["divawins"]}`); //division wins
      if(divb[homeTeam]){ //if opponent is in opposite division
        seasonStats["divawinsvsdivb"] = !isNaN(parseInt(seasonStats["divawinsvsdivb"])) ? parseInt(seasonStats["divawinsvsdivb"]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${divaname} Wins vs ${divbname}: ${seasonStats["divawinsvsdivb"]}`); //wins vs other division
      } else {//oppenent is in same division
        seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${awayTeam} Division Wins: ${seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`]}`); //Away Team wins vs division
      }
    } else { //if away team loses game
      seasonStats["divalosses"] = !isNaN(parseInt(seasonStats["divalosses"])) ? parseInt(seasonStats["divalosses"]) - 1 : "";
      if(DEBUG) console.log(`Updating Season ${divaname} Losses: ${seasonStats["divalosses"]}`); //division losses
      if(divb[homeTeam]){ //if opponent is in division B
        seasonStats["divalossesvsdivb"] = !isNaN(parseInt(seasonStats["divalossesvsdivb"])) ? parseInt(seasonStats["divalossesvsdivb"]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${divaname} Losses vs ${divbname}: ${seasonStats["divalossesvsdivb"]}`); //losses vs other division
      } else {//oppenent is in same division
        seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${awayTeam} Division Losses: ${seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`]}`); //Away Team losses vs division
      }
    }
  } else if(divb[awayTeam]){ //if away team is in division B
    seasonStats["divbpoints"] = !isNaN(parseInt(seasonStats["divbpoints"])) ? parseInt(seasonStats["divbpoints"]) - awayScore : "";
    if(DEBUG) console.log(`Updating Season Total ${divbname} Points: ${seasonStats["divbpoints"]}`); //division points
    if(didTeamWin(awayTeam, boxscore)){ //if away team is in division B and away team wins
      seasonStats["divbwins"] = !isNaN(parseInt(seasonStats["divbwins"])) ? parseInt(seasonStats["divbwins"]) - 1 : "";
      if(DEBUG) console.log(`Updating Season ${divbname} Wins: ${seasonStats["divbwins"]}`); //division wins
      if(divb[homeTeam]){ //if opponent is in division
        seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${awayTeam} Division Wins: ${seasonStats[`team${teams[awayTeam]["Short Code"]}divwins`]}`); //Away Team wins vs division
      }
    } else {
      seasonStats["divblosses"] = !isNaN(parseInt(seasonStats["divblosses"])) ? parseInt(seasonStats["divblosses"]) - 1 : "";
      if(DEBUG) console.log(`Updating Season ${divbname} Losses: ${seasonStats["divblosses"]}`); //division losses
      if(divb[homeTeam]){ //if opponent is in division
        seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`] = !isNaN(parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`])) ? parseInt(seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${awayTeam} Division Losses: ${seasonStats[`team${teams[awayTeam]["Short Code"]}divlosses`]}`); //Away Team losses vs division
      }
    }
  }
  if(DEBUG) console.log(`Updating ${homeTeam} Season Stats...`);
  seasonStats[`team${teams[homeTeam]["Short Code"]}pointsfor`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pointsfor`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pointsfor`]) - homeScore : "";
  if(DEBUG) console.log(`Updating Season ${homeTeam} Points For: ${seasonStats[`team${teams[homeTeam]["Short Code"]}pointsfor`]}`); //home Team Points For
  seasonStats[`team${teams[homeTeam]["Short Code"]}pointsagainst`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pointsagainst`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pointsagainst`]) - awayScore : "";
  if(DEBUG) console.log(`Updating Season ${homeTeam} Points Against: ${seasonStats[`team${teams[homeTeam]["Short Code"]}pointsagainst`]}`); //home Team Points Against
  seasonStats[`team${teams[homeTeam]["Short Code"]}pfvsteam${teams[awayTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pfvsteam${teams[awayTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}pfvsteam${teams[awayTeam]["Short Code"]}`]) - homeScore : "";
  if(DEBUG) console.log(`Updating Season ${homeTeam} Points Against vs. ${awayTeam}: ${seasonStats[`team${teams[homeTeam]["Short Code"]}pointsagainst`]}pfvsteam${teams[awayTeam]["Short Code"]}`); //home Team Points Against vs away Team
  if(didTeamWin(homeTeam, boxscore)){ //if home team wins
    seasonStats[`team${teams[homeTeam]["Short Code"]}wins`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}wins`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}wins`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${homeTeam} Wins: ${seasonStats[`team${teams[homeTeam]["Short Code"]}wins`]}`); //home Team wins
    seasonStats[`team${teams[homeTeam]["Short Code"]}homewins`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}homewins`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}homewins`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${homeTeam} Home Wins: ${seasonStats[`team${teams[homeTeam]["Short Code"]}homewins`]}`); //home Team wins at Home
    seasonStats[`team${teams[homeTeam]["Short Code"]}winsvsteam${teams[awayTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}winsvsteam${teams[awayTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}winsvsteam${teams[awayTeam]["Short Code"]}`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${homeTeam} Wins vs ${awayTeam}: ${seasonStats[`team${teams[homeTeam]["Short Code"]}winsvsteam${teams[awayTeam]["Short Code"]}`]}`); //home Team wins vs away Team
  } else { //if home team loses
    seasonStats[`team${teams[homeTeam]["Short Code"]}losses`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}losses`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}losses`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${homeTeam} Losses: ${seasonStats[`team${teams[homeTeam]["Short Code"]}losses`]}`); //home Team losses
    seasonStats[`team${teams[homeTeam]["Short Code"]}homelosses`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}homelosses`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}homelosses`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${homeTeam} Home Losses: ${seasonStats[`team${teams[homeTeam]["Short Code"]}homelosses`]}`); //home Team losses at Home
    seasonStats[`team${teams[homeTeam]["Short Code"]}lossesvsteam${teams[awayTeam]["Short Code"]}`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}lossesvsteam${teams[awayTeam]["Short Code"]}`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}lossesvsteam${teams[awayTeam]["Short Code"]}`]) - 1 : "";
    if(DEBUG) console.log(`Updating Season ${homeTeam} Losses vs ${awayTeam}: ${seasonStats[`team${teams[homeTeam]["Short Code"]}lossesvsteam${teams[awayTeam]["Short Code"]}`]}`); //home Team losses vs away Team
  }
  if(diva[homeTeam]){ //if home team is in division A
    seasonStats["divapoints"] = !isNaN(parseInt(seasonStats["divapoints"])) ? parseInt(seasonStats["divapoints"]) - homeScore : "";
    if(DEBUG) console.log(`Updating Season Total ${divaname} Points: ${seasonStats["divapoints"]}`); //division points
    if(didTeamWin(homeTeam, boxscore)){ //if home team is in division A and home team wins
      seasonStats["divawins"] = !isNaN(parseInt(seasonStats["divawins"])) ? parseInt(seasonStats["divawins"]) - 1 : "";
      if(DEBUG) console.log(`Updating Season ${divaname} Wins: ${seasonStats["divawins"]}`); //division wins
      if(divb[awayTeam]){ //if opponent is in opposite division
        seasonStats["divawinsvsdivb"] = !isNaN(parseInt(seasonStats["divawinsvsdivb"])) ? parseInt(seasonStats["divawinsvsdivb"]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${divaname} Wins vs ${divbname}: ${seasonStats["divawinsvsdivb"]}`); //wins vs other division
      } else {//oppenent is in same division
        seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${homeTeam} Division Wins: ${seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`]}`); //home Team wins vs division
      }
    } else { //if home team loses game
      seasonStats["divalosses"] = !isNaN(parseInt(seasonStats["divalosses"])) ? parseInt(seasonStats["divalosses"]) - 1 : "";
      if(DEBUG) console.log(`Updating Season ${divaname} Losses: ${seasonStats["divalosses"]}`); //division losses
      if(divb[awayTeam]){ //if opponent is in division B
        seasonStats["divalossesvsdivb"] = !isNaN(parseInt(seasonStats["divalossesvsdivb"])) ? parseInt(seasonStats["divalossesvsdivb"]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${divaname} Losses vs ${divbname}: ${seasonStats["divalossesvsdivb"]}`); //losses vs other division
      } else {//oppenent is in same division
        seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${homeTeam} Division Losses: ${seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`]}`); //home Team losses vs division
      }
    }
  } else if(divb[homeTeam]){ //if home team is in division B
    seasonStats["divbpoints"] = !isNaN(parseInt(seasonStats["divbpoints"])) ? parseInt(seasonStats["divbpoints"]) - homeScore : "";
    if(DEBUG) console.log(`Updating Season Total ${divbname} Points: ${seasonStats["divbpoints"]}`); //division points
    if(didTeamWin(homeTeam, boxscore)){ //if home team is in division B and home team wins
      seasonStats["divbwins"] = !isNaN(parseInt(seasonStats["divbwins"])) ? parseInt(seasonStats["divbwins"]) - 1 : "";
      if(DEBUG) console.log(`Updating Season ${divbname} Wins: ${seasonStats["divbwins"]}`); //division wins
      if(divb[awayTeam]){ //if opponent is in division
        seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${homeTeam} Division Wins: ${seasonStats[`team${teams[homeTeam]["Short Code"]}divwins`]}`); //home Team wins vs division
      }
    } else {
      seasonStats["divblosses"] = !isNaN(parseInt(seasonStats["divblosses"])) ? parseInt(seasonStats["divblosses"]) - 1 : "";
      if(DEBUG) console.log(`Updating Season ${divbname} Losses: ${seasonStats["divblosses"]}`); //division losses
      if(divb[awayTeam]){ //if opponent is in division
        seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`] = !isNaN(parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`])) ? parseInt(seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`]) - 1 : "";
        if(DEBUG) console.log(`Updating Season ${homeTeam} Division Losses: ${seasonStats[`team${teams[homeTeam]["Short Code"]}divlosses`]}`); //home Team losses vs division
      }
    }
  }
  
  seasonStats = LeagueofBrothersFunctions.determineStandings(seasonStats,teams);

  return seasonStats;

}
/**
 * remove team stats from boxscore to the team Stats Sheet 
 *
 * @param {object} teamStats
 * @param {object} boxscore
 * @param {string} awayHome
 * @return {object} returns modified stat sheet
 */
function removeTeamStats(teamStats, boxscore, awayHome){
  let hfa = seasons[boxscore["Finals"]["Year"]]["HFA"];
  let pointsfor = awayHome == "Home Team" ? boxscore["Finals"][`${awayHome} Score`] - hfa : boxscore["Finals"][`${awayHome} Score`];
  let pointsagainst = awayHome == "Away Team" ? boxscore["Finals"][`Home Team Score`] - hfa : boxscore["Finals"][`Away Team Score`];
  teamStats["pointsfor"] = !isNaN(parseInt(teamStats["pointsfor"])) ? parseInt(teamStats["pointsfor"]) - pointsfor : "";
  if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${teamStats["pointsfor"]} points for`);
  teamStats["pointsagainst"] = !isNaN(parseInt(teamStats["pointsagainst"])) ? parseInt(teamStats["pointsagainst"]) - pointsagainst : "";
  if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${teamStats["pointsagainst"]} points against`);
  if(didTeamWin(boxscore["Finals"][awayHome], boxscore)){
    teamStats["wins"] = !isNaN(parseInt(teamStats["wins"])) ? parseInt(teamStats["wins"]) - 1 : "";
    if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${teamStats["wins"]} wins`);
  } else {
    teamStats["losses"] = !isNaN(parseInt(teamStats["losses"])) ? parseInt(teamStats["losses"]) - 1 : "";
    if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${teamStats["losses"]} losses`);
  }

  return teamStats;
}
/**
 * remove owner stats from old boxscore to the owner Stats Sheet 
 *
 * @param {object} scores
 * @param {object} boxscore
 * @param {string} awayHome
 * @return {object} returns modified stat sheet
 */
function removeOwnerStats(stats, boxscore, awayHome){
  let hfa = seasons[boxscore["Finals"]["Year"]]["HFA"];
  let pointsfor = awayHome == "Home Team" ? boxscore["Finals"][`${awayHome} Score`] - hfa : boxscore["Finals"][`${awayHome} Score`];
  let pointsagainst = awayHome == "Away Team" ? boxscore["Finals"][`Home Team Score`] - hfa : boxscore["Finals"][`Away Team Score`];
  stats["pointsfor"] = !isNaN(parseInt(stats["pointsfor"])) ? parseInt(stats["pointsfor"]) - pointsfor : "";
  if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${stats["pointsfor"]} points for`);
  stats["pointsagainst"] = !isNaN(parseInt(stats["pointsagainst"])) ? parseInt(stats["pointsagainst"]) - pointsagainst : "";
  if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${stats["pointsagainst"]} points against`);
  if(didTeamWin(boxscore["Finals"][awayHome], boxscore)){
    stats["wins"] = !isNaN(parseInt(stats["wins"])) ? parseInt(stats["wins"]) - 1 : "";
    if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${stats["wins"]} wins`);
  } else {
    stats["losses"] = !isNaN(parseInt(stats["losses"])) ? parseInt(stats["losses"]) - 1 : "";
    if(DEBUG) console.log(`Processing ${boxscore["Finals"][awayHome]} Stats: ${stats["losses"]} losses`);
  }

  return stats;
}
/**
 * remove player stats from old boxscore to the player Stats Sheet 
 *
 * @param {object} playerStats
 * @param {object} boxscore
 * @param {string} awayHome
 * @return {object} returns modified stat sheet
 */
function removePlayerStats(playerStats, boxscore, allTimeScores, awayHome, boxscoreEntries){
  let playerName = playerStats["name"];
  playerStats["points"] = allTimeScores[playerName]["Points"];
  if(DEBUG) console.log(`Updating ${playerName} points: ${playerStats["points"]}`);
  playerStats["rank"] = allTimeScores[playerName]["Rank"];
  if(DEBUG) console.log(`Updating ${playerName} rank: ${playerStats["rank"]}`);
  playerStats["posrank"] = allTimeScores[playerName]["PosRank"];
  if(DEBUG) console.log(`Updating ${playerName} posrank: ${playerStats["posrank"]}`);
  if(awayHome.indexOf("away") > -1){
    if(didTeamWin(boxscore["Finals"]["Away Team"], boxscore)){
      playerStats["wins"] = !isNaN(parseInt(playerStats["wins"])) ? parseInt(playerStats["wins"]) - 1 : "";
      if(DEBUG) console.log(`Updating ${playerName} wins: ${playerStats["wins"]}`);
    } else {
      playerStats["losses"] = !isNaN(parseInt(playerStats["losses"])) ? parseInt(playerStats["losses"]) - 1 : "";
      if(DEBUG) console.log(`Updating ${playerName} losses: ${playerStats["losses"]}`);
    }
    if(!allTimeScores[`${teams[boxscore["Finals"]["Away Team"]]["Short Code"]} Starts`]){
      playerStats["teams"] = LeagueofBrothersFunctions.removeSubstring(boxscore["Finals"]["Away Team"],playerStats["teams"]);
      if(DEBUG) console.log(`Removing ${playerName} teams: ${playerStats["teams"]}`);
    }
  } else {
    if(didTeamWin(boxscore["Finals"]["Home Team"], boxscore)){
      playerStats["wins"] = !isNaN(parseInt(playerStats["wins"])) ? parseInt(playerStats["wins"]) - 1 : "";
      if(DEBUG) console.log(`Updating ${playerName} wins: ${playerStats["wins"]}`);
    } else {
      playerStats["losses"] = !isNaN(parseInt(playerStats["losses"])) ? parseInt(playerStats["losses"]) - 1 : "";
      if(DEBUG) console.log(`Updating ${playerName} losses: ${playerStats["losses"]}`);
    }
    if(!allTimeScores[`${teams[boxscore["Finals"]["Home Team"]]["Short Code"]} Starts`]){
      playerStats["teams"] = LeagueofBrothersFunctions.removeSubstring(boxscore["Finals"]["Home Team"],playerStats["teams"]);
      if(DEBUG) console.log(`Removing ${playerName} teams: ${playerStats["teams"]}`);
    }
  }
  if((playerStats["hiweek"] == boxscore["Finals"]["Week"] && playerStats["hiyear"] == boxscore["Finals"]["Year"]) || (playerStats["loweek"] == boxscore["Finals"]["Week"] && playerStats["loyear"] == boxscore["Finals"]["Year"]) || (playerStats["firstweek"] == boxscore["Finals"]["Week"] && playerStats["firstyear"] == boxscore["Finals"]["Year"])){

    if(DEBUG) console.log(`Updating ${playerName} Personal Bests`);

    let firstId = 0;
    let hiId = 0;
    let loId = 0;
    for(let [index,line] of Object.entries(boxscoreEntries)){
      if(index == -1 || line["Player Name"] != playerName)
      continue;

      let week = line["Week"];
      let year = line["Year"];
      let id = line["ID"];
      let awayTeam = line["Away Team"];
      let homeTeam = line["Home Team"];
      let score = line["Points"];
      let ahFlag = line["Position"].indexOf("away") > - 1 ? true : false;
      let flag = LeagueofBrothersFunctions.compareDates(week,year,playerStats["firstweek"],playerStats["firstyear"]) || firstId == 0;
      playerStats["firstscore"] = flag ? score : playerStats["firstscore"];
      playerStats["firstweek"] = flag ? week : playerStats["firstweek"];
      playerStats["firstyear"] = flag ? year : playerStats["firstyear"];
      playerStats["firstawayteam"] = flag ? awayTeam : playerStats["firstawayteam"];
      playerStats["firsthometeam"] = flag ? homeTeam : playerStats["firsthometeam"];
      playerStats["firstawayhome"] = flag ? ahFlag : playerStats["firstawayhome"];
      firstId = flag ? id : firstId;
      flag = score > playerStats["hiscore"] || (score == playerStats["hiscore"] && LeagueofBrothersFunctions.compareDates(week,year,playerStats["hiweek"],playerStats["hiyear"])) || hiId == 0;
      playerStats["hiscore"] = flag ? score : playerStats["hiscore"];
      playerStats["hiweek"] = flag ? week : playerStats["hiweek"];
      playerStats["hiyear"] = flag ? year : playerStats["hiyear"];
      playerStats["hiawayteam"] = flag ? awayTeam : playerStats["hiawayteam"];
      playerStats["hihometeam"] = flag ? homeTeam : playerStats["hihometeam"];
      playerStats["hiawayhome"] = flag ? ahFlag : playerStats["hiawayhome"];
      hiId = flag ? id : hiId;
      flag = score < playerStats["loscore"] || (score == playerStats["loscore"] && LeagueofBrothersFunctions.compareDates(week,year,playerStats["loweek"],playerStats["loyear"])) || loId == 0;
      playerStats["loscore"] = flag ? score : playerStats["loscore"];
      playerStats["loweek"] = flag ? week : playerStats["loweek"];
      playerStats["loyear"] = flag ? year : playerStats["loyear"];
      playerStats["loawayteam"] = flag ? awayTeam : playerStats["loawayteam"];
      playerStats["lohometeam"] = flag ? homeTeam : playerStats["lohometeam"];
      playerStats["loawayhome"] = flag ? ahFlag : playerStats["loawayhome"];
      loId = flag ? id : loId;
    }
    if(DEBUG) console.log(`New PBs- First: ${playerStats["firstscore"]}, Week ${playerStats["firstweek"]} ${playerStats["firstyear"]}`);
    if(DEBUG) console.log(`New PBs- Hi: ${playerStats["hiscore"]}, Week ${playerStats["hiweek"]} ${playerStats["hiyear"]}`);
    if(DEBUG) console.log(`New PBs- Lo: ${playerStats["loscore"]}, Week ${playerStats["loweek"]} ${playerStats["loyear"]}`);
  }
  
  return playerStats;
}
/**
 * Checks headers of scores table for header, if not present adds them
 *
 * @param {object} scores
 * @param {number} year
 * @return {object} returns modified scoring sheet
 */
function addHeader(obj, header){
  if(DEBUG) console.log(`Checking headers for specified header ${header}...`);
  for(let [index,row] of Object.entries(obj)){
    if(index == -1){
      continue;
    }
    headers = Object.keys(row);
    if(!(`${header} Points` in row)){
      if(DEBUG) console.log("Header not found, adding to obj...");
      row[`${header} Points`] = "";
    }
    if(!(`${header} Starts` in row)){
      row[`${header} Starts`] = "";
    }
    if(!(`${header} Avg` in row)){
      row[`${header} Avg`] = "";
    }
    if(!(`${header} Rank` in row)){
      row[`${header} Rank`] = "";
    }
    if(!(`${header} PosRank` in row)){
      row[`${header} PosRank`] = "";
    }
  }
  return obj;
}
/**
 * Checks headers of scores table and sorts them team first and then year
 *
 * @param {object} scores
 * @return {object} returns modified scoring sheet
 */
function sortHeaders(obj){
  if(DEBUG) console.log(`Sorting headers...`);
  let newObj = {};
  newObj[-1] = obj[-1];
  for(let [index,row] of Object.entries(obj)){
    if(index == -1){
      continue;
    }
    headers = Object.keys(row);
    let newRow = {};
    sortedHeaders = headers.sort(function(a, b) {
      let priorityKeys = ["POS", "Name", "Points", "Starts", "Avg", "Rank", "PosRank"];
      // Check if 'a' or 'b' is one of the priority keys
      let aPriority = priorityKeys.includes(a);
      let bPriority = priorityKeys.includes(b);
      
      if (aPriority && !bPriority) return -1;
      if (!aPriority && bPriority) return 1;
      if (aPriority && bPriority) return priorityKeys.indexOf(a) - priorityKeys.indexOf(b);
      
      // If neither 'a' nor 'b' are priority keys, compare by type (letter first, then number)
      let asplit = a.split(' ');
      let bsplit = b.split(' ');

      if(asplit[0] === bsplit[0]) return priorityKeys.indexOf(asplit[1]) - priorityKeys.indexOf(bsplit[1]);

      let aIsLetterPrefix = isNaN(asplit[0]) || asplit[0] < 500;
      let bIsLetterPrefix = isNaN(bsplit[0]) || bsplit[0] < 500;

      if (aIsLetterPrefix && !bIsLetterPrefix) return -1;
      if (!aIsLetterPrefix && bIsLetterPrefix) return 1;

      // If both are letter-prefixed or both are number-prefixed, sort alphabetically or numerically
      return a.localeCompare(b, undefined, { numeric: true });
    });
    for(let header of sortedHeaders){
      newRow[header] = row[header];
    }
    newObj[index] = newRow;
  }
  return newObj;
}
/**
 * Checks boxscore to see if team won, HFA must be added before hand
 *
 * @param {string} team
 * @param {boxscore} year
 * @return {boolean} returns true if yes or false if no
 */
function didTeamWin(team, boxscore){
  let awayScore = boxscore["Finals"]["Away Team Score"];
  let homeScore = boxscore["Finals"]["Home Team Score"];
  let awayTeam = boxscore["Finals"]["Away Team"];
  let homeTeam = boxscore["Finals"]["Home Team"];
  if(team != awayTeam && team != homeTeam){
    if(DEBUG) console.log("Team did not participate in game");
    return false;
  } 
  if(team == awayTeam){
    if(awayScore > homeScore){
      if(DEBUG) console.log(`Away Team ${team} won game ${awayScore}-${homeScore}`);
      return true;
    } else {
      if(DEBUG) console.log(`Away Team ${team} lost game ${awayScore}-${homeScore}`);
      return false;
    }
  } else {
    if(awayScore > homeScore){
      if(DEBUG) console.log(`Home Team ${team} lost game ${awayScore}-${homeScore}`);
      return false;
    } else {
      if(DEBUG) console.log(`Home Team ${team} won game ${awayScore}-${homeScore}`);
      return true;
    }
  }
}
/**
 * Creates new season and adds it to seasons obj
 *
 * @param {object} seasons
 * @param {number} year
 * @return {object} returns modified scoring sheet
 */
function createNewSeason(year){

  //get DATA/Seasons folder
  let folder = DriveApp.getFolderById(LeagueofBrothersFunctions.getGlobalVar("seasonsFolder"));
  // Check if folder exists
  if (!folder) {
    if(DEBUG) console.log(`Folder not found!`);
    return seasons;
  }

  //Create the new spreadsheet
  let sheet = SpreadsheetApp.create(`DATA_${year}`);
  let id = sheet.getId();

  //move it to the data dir
  DriveApp.getFileById(id).moveTo(folder);

  //Rename the default page
  let defaultSheet = sheet.getSheets()[0];
  defaultSheet.setName("Scoring");
  let scoringGid = 0;
  //Create Stats page
  let statsSheet = sheet.insertSheet("Standings",1);
  let statsGid = statsSheet.getSheetId();

  seasons[year] = {
    "Year" : year,
  	"ID" : id,
    "Scoring GID" : 0,
    "Standings GID" : statsGid,
    "HFA" : hfa,
    "Num Weeks" :	numWeeks,
    "Num Teams" : numTeams
    };
  
  let headers = new Array("POS","Player Name", "Points", "Starts", "Avg", "Rank", "PosRank");

  let teams = divb ? `${diva}|${divb}` : diva;
  let seasonTeams = teams.split('|');
  for(let team of seasonTeams)
    headers.push(team + " Points", team + " Starts", team + " Avg",
    team + " Rank", team + " PosRank");

  defaultSheet.getRange(1,1,1,headers.length).setValues([headers]);
  defaultSheet.getRange(1,1,1,headers.length).setNumberFormat('@STRING@');
  
  let statsData = prepSeasonStatsSheet(year);

  statsData[-1] = {
    "id" : id,
    "gid" : statsGid
  };
  
  LeagueofBrothersFunctions.objToGoogleSheets(statsData, true);

  LeagueofBrothersFunctions.objToGoogleSheets(seasons, false);

  return seasons;

}
/**
 * Sorts the scores object by "Points" and then sets the rank and PosRank
 *
 * @param {object} scores
 * @param {string} header
 * @return {object} returns modified scoring sheet
 */
function rankPlayers(scores, header = "", index = "Name"){

  let scoreKey = "Points";
  let startKey = "Starts";
  let rankKey = "Rank";
  let posRankKey = "PosRank"

  if(header) {
    scoreKey = `${header} ${scoreKey}`;
    startKey = `${header} ${startKey}`;
    rankKey = `${header} ${rankKey}`;
    posRankKey = `${header} ${posRankKey}`;
  }
  //sort playertable by score.
  scores = LeagueofBrothersFunctions.sortObject(scores, scoreKey, index);
  
  //performance is approx 33 seconds to calculate entire history, ranking adds how much time?
  //iterate through table and add ranks
  let rnk = 1;
  let qbrnk = 1;
  let rbrnk = 1;
  let wrrnk = 1;
  let ternk = 1;
  let dstrnk = 1;
  let krnk = 1;
  let lastscore = 0;
  let ties = 0;
  let qbties = 0;
  let rbties = 0;
  let wrties = 0;
  let teties = 0;
  let dstties = 0;
  let kties = 0;

  for(let [index, row] of Object.entries(scores)){

    if(index == -1){
      continue;
    }

    if((startKey in row) && row[startKey] > 0){
      if(lastscore == row[scoreKey]) {
        ties++;
      } else {
        ties = 0;
        qbties = 0;
        rbties = 0;
        wrties = 0;
        teties = 0;
        dstties = 0;
        kties = 0;
      }
      row[rankKey] = (rnk - ties).toFixed(0);
    
      
      switch(row["POS"]){
        case "QB":
          row[posRankKey] = (qbrnk - qbties).toFixed(0);
          qbrnk++;
          qbties++;
          break;
        case "RB":
          row[posRankKey] = (rbrnk - rbties).toFixed(0);
          rbrnk++;
          rbties++;
          break;
        case "WR":
          row[posRankKey] = (wrrnk - wrties).toFixed(0);
          wrrnk++;
          wrties++;
          break;
        case "TE":
          row[posRankKey] = (ternk - teties).toFixed(0);
          ternk++;
          teties++;
          break;
        case "DST":
          row[posRankKey] = (dstrnk - dstties).toFixed(0);
          dstrnk++;
          dstties++;
          break;
        case "K":
          row[posRankKey] = (krnk - kties).toFixed(0);
          krnk++;
          kties++;
          break;
      }
      lastscore = row[scoreKey];
      rnk++;
    } 
  }
  return scores;
}
/**
 * Reprocess all boxscores to get current state in case of mistakes, etc.
 * @return {object} returns null
 */
function reprocessBoxscores(){

  //create objects for each type
  let attempts = 0;
  //wait for vars to load
  while (!seasons || !teams || !players){
    Utilities.sleep(1000);
    attempts++;
    if(attempts > 10)
      return false;
  }
  let owners = {};

  //load up owners object
  if(DEBUG) console.log('loading owner data');
  try {
    owners = LeagueofBrothersFunctions.googleSheetsToObj(LeagueofBrothersFunctions.getGlobalVar("ownersID"));
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  let boxscores = {};
  let boxscoreEntries,boxscoresFinals;
  if(DEBUG) console.log('processing boxscore data');
  try {
    if(DEBUG) console.log("Loading Existing Boxscores....");
    let id = LeagueofBrothersFunctions.getGlobalVar("boxscoreID");
    let gid = LeagueofBrothersFunctions.getGlobalVar("boxscoreFinalsGID");
    boxscoresEntries = LeagueofBrothersFunctions.googleSheetsToObj(id, 0, false, true, 9);
    boxscoresFinals = LeagueofBrothersFunctions.googleSheetsToObj(id, gid);
  } catch (error){
    if(DEBUG ) console.log(error.message);
    return false;
  }
  
  //create players index scoring page
  if(DEBUG) console.log("Preparing AllTime Scoring Tables");

  let scores = {};
  
  scores[-1] = { 
    "id" :playersIndexID,
    "gid" : playersScoringGID
  };
  
  if(DEBUG) console.log("Preparing Season Scoring Tables");
  let seasonsScores = {};
  let seasonsStats = {};
  for(let [index, season] of Object.entries(seasons)){
    if(index == -1){
      continue;
    }
    let year = season["Year"];
    let seasonScores = {};
    seasonScores[-1] = {
      "id" : season["ID"],
      "gid" : 0
    };
    let seasonStats = LeagueofBrothersFunctions.prepSeasonStatsSheet(year);
    seasonStats[-1] = {
      "id" : season["ID"],
      "gid" : season["Standings GID"]
    };
    seasonsScores[year] = seasonScores;
    seasonsStats[year] = seasonStats;
  }

  if(DEBUG) console.log("Preparing Team Scoring Tables");
  let teamsScores = {};
  let teamsStats = {};
  for(let [index, team] of Object.entries(teams)){
    if(index == -1 || !("Short Code" in team)){
      continue;
    }
    let shortCode = team["Short Code"];
    let teamScores = {};
    teamScores[-1] = {
      "id" : team["ID"],
      "gid" : team["Stats GID"]
    };
    let teamStats = LeagueofBrothersFunctions.prepTeamStatsSheet(team);
    teamStats[-1] = {
      "id" : team["ID"],
      "gid" : team["Stats GID"]
    };
    teamsScores[shortCode] = teamScores;
    teamsStats[shortCode] = teamStats;
  }

  if(DEBUG) console.log("Preparing Player Scoring Tables");
  let playersScores = {};
  let playersStats = {};
  let newPlayerScores = {
    "Year" : "",
    "Points" : "",
    "Starts" : "",
    "Avg" : "",
    "Rank" : "",
    "PosRank" : ""
  };
  for(let [index, team] of Object.entries(teams)){
    if(index == -1){
      continue;
    }
    let shortCode = team["Short Code"];
    newPlayerScores[`${shortCode} Points`] = "";
    newPlayerScores[`${shortCode} Starts`] = "";
    newPlayerScores[`${shortCode} Avg`] = "";
    newPlayerScores[`${shortCode} Rank`] = "";
    newPlayerScores[`${shortCode} PosRank`] = "";
  }
  for(let [index, player] of Object.entries(players)){
    if(index == -1){
      continue;
    }
    let playerName = player["Name"];
    let playerScores = {
        "Alltime" : {...newPlayerScores}
    };
    playerScores["Alltime"]["Year"] = "Alltime";
    
    playerScores[-1] = { "id" : player["ID"], "gid" : 0 };
    let playerStats = LeagueofBrothersFunctions.prepPlayerStatsSheet(player);
    playerStats[-1] = {
      "id" : player["ID"],
      "gid" : player["Stats GID"]
    };
    playersScores[playerName] = playerScores;
    playersStats[playerName] = playerStats;
  }

  if(DEBUG) console.log("Preparing Owner Stat Sheets");

  let ownersStats = {};
  for(let [index, owner] of Object.entries(owners)){
    if(index == -1){
      continue;
    }
    let ownerStats;
    try {
      ownerStats = LeagueofBrothersFunctions.googleSheetsToObj(owner["id"]);
    } catch (error) {
      if(DEBUG ) console.log(error.message);
      return false;
    }
    ownersStats[owner["name"]] = ownerStats;
  }

  for(let index of Object.keys(boxscoresFinals)){
    if(index == -1){
      continue;
    }
    let boxscore = initBoxscoreObj(index,boxscoresEntries,boxscoresFinals); 
    let year = boxscore["Finals"]["Year"];
    if(DEBUG) console.log(`Processing ${boxscore["Finals"]["ID"]} Scores...`);
    let len = Object.values(scores);
    if(len.length <= 1){
      let playerName = boxscore["Entries"]["awayqb"]["Player Name"];
      scores[playerName] = {
        "POS" : boxscore["Entries"]["awayqb"]["Player Position"],
        "Name" :  playerName,
        "Points" : 0,
        "Starts" : 0,
        "Avg" : 0,
        "Rank" : "",
        "PosRank" : ""
      };
    }
    scores = addHeader(scores,year);
    scores = addHeader(scores,teams[boxscore["Finals"]["Away Team"]]["Short Code"]);
    scores = addHeader(scores,teams[boxscore["Finals"]["Home Team"]]["Short Code"]);
    scores = addAllTimeScores(scores, boxscore);
    if(DEBUG) console.log(`Finished Processing All Time Scores!`);
    let seasonScores = seasonsScores[year];
    len = Object.values(seasonScores);
    if(len.length <= 1){
      let playerName = boxscore["Entries"]["awayqb"]["Player Name"];
      seasonScores[playerName] = {
        "POS" : boxscore["Entries"]["awayqb"]["Player Position"],
        "Player Name" :  playerName,
        "Points" : 0,
        "Starts" : 0,
        "Avg" : 0,
        "Rank" : "",
        "PosRank" : ""
      };
    }
    seasonScores = addHeader(seasonScores,teams[boxscore["Finals"]["Away Team"]]["Short Code"]);
    seasonScores = addHeader(seasonScores,teams[boxscore["Finals"]["Home Team"]]["Short Code"]);
    seasonScores = addSeasonScores(seasonScores, boxscore, scores);
    let seasonStats = seasonsStats[year];
    if(DEBUG) console.log(`Updating ${year} Stats...`);
    seasonStats = updateSeasonStats(seasonStats,boxscore);
    if(DEBUG) console.log(`Finished Processing ${year} Stats!`);
    let awayTeamScores = teamsScores[teams[boxscore["Finals"]["Away Team"]]["Short Code"]];
    len = Object.values(awayTeamScores);
    if(len.length <= 1){
      let playerName = boxscore["Entries"]["awayqb"]["Player Name"];
      awayTeamScores[playerName] = {
        "POS" : boxscore["Entries"]["awayqb"]["Player Position"],
        "Player Name" :  playerName,
        "Points" : 0,
        "Starts" : 0,
        "Avg" : 0,
        "Rank" : "",
        "PosRank" : ""
      };
    }
    awayTeamScores = addHeader(awayTeamScores,year);
    if(DEBUG) console.log(`Loading ${boxscore["Finals"]["Away Team"]} scores...`);
    awayTeamScores = addTeamScores(awayTeamScores, boxscore, scores, seasonScores, "away");
    if(DEBUG) console.log(`Finished Processing ${boxscore["Finals"]["Away Team"]} Scores!`);
    let homeTeamScores = teamsScores[teams[boxscore["Finals"]["Home Team"]]["Short Code"]];
    len = Object.values(homeTeamScores);
    if(len.length <= 1){
      let playerName = boxscore["Entries"]["homeqb"]["Player Name"];
      homeTeamScores[playerName] = {
        "POS" : boxscore["Entries"]["homeqb"]["Player Position"],
        "Player Name" :  playerName,
        "Points" : 0,
        "Starts" : 0,
        "Avg" : 0,
        "Rank" : "",
        "PosRank" : ""
      };
    }
    homeTeamScores = addHeader(homeTeamScores,year);
    if(DEBUG) console.log(`Loading ${boxscore["Finals"]["Home Team"]} stats...`);
    homeTeamScores = addTeamScores(homeTeamScores, boxscore, scores, seasonScores, "home");
    if(DEBUG) console.log(`Finished Processing ${boxscore["Finals"]["Home Team"]} Scores!`);
    let awayTeamStats = teamsStats[teams[boxscore["Finals"]["Away Team"]]["Short Code"]];
    if(DEBUG) console.log(`Loading ${boxscore["Finals"]["Away Team"]} scores...`);
    awayTeamStats = updateTeamStats(awayTeamStats, boxscore, "Away Team");
    if(DEBUG) console.log(`Finished Processing ${boxscore["Finals"]["Away Team"]} Stats!`);
    let homeTeamStats = teamsStats[teams[boxscore["Finals"]["Home Team"]]["Short Code"]];;
    if(DEBUG) console.log(`Loading ${boxscore["Finals"]["Home Team"]} stats...`);
    homeTeamStats = updateTeamStats(homeTeamStats, boxscore, "Home Team");
    if(DEBUG) console.log(`Finished Processing ${boxscore["Finals"]["Home Team"]} Stats!`);
    if(DEBUG) console.log(`Updating Owners Stats!`);
    let awayOwner,awayOwnerStats;
    for(let [name, owner] of Object.entries(owners)){
      if(name == -1)
        continue;
      if(DEBUG) console.log(`Confirming Ownership history for ${owner["name"]} for team ${boxscore["Finals"]["Away Team"]}`);
      if(LeagueofBrothersFunctions.confirmOwnershipHistory(boxscore["Finals"]["Week"], boxscore["Finals"]["Year"],owner["ownership history"],teams[boxscore["Finals"]["Away Team"]]["Short Code"])){
        awayOwner = owner;
        break;
      }
    }
    if(DEBUG) console.log(`Loading Away Team Owner...`);
    awayOwnerStats = ownersStats[awayOwner["name"]];
    if(DEBUG) console.log(`Updating ${awayOwner["name"]} Stats!`);
    awayOwnerStats = updateOwnerStats(awayOwnerStats, boxscore, "Away Team");
    if(DEBUG) console.log(`Finished Updating ${awayOwner["name"]} Stats!`);
    let homeOwner,homeOwnerStats;
    for(let [name,owner] of Object.entries(owners)){
      if(name == -1)
        continue;
      if(DEBUG) console.log(`Confirming Ownership history for ${owner["name"]} for team ${boxscore["Finals"]["Home Team"]}`);
      if(LeagueofBrothersFunctions.confirmOwnershipHistory(boxscore["Finals"]["Week"], boxscore["Finals"]["Year"],owner["ownership history"],teams[boxscore["Finals"]["Home Team"]]["Short Code"])){
        homeOwner = owner;
        break;
      }
    }
    if(DEBUG) console.log(`Loading Home Team Owner...`);
    homeOwnerStats = ownersStats[homeOwner["name"]];
    if(DEBUG) console.log(`Updating ${homeOwner["name"]} Stats!`);
    homeOwnerStats = updateOwnerStats(homeOwnerStats, boxscore, "Home Team");
    if(DEBUG) console.log(`Rolling through the boxscore...`);
    let keys = Object.keys(boxscore["Entries"]);
    for(let key of keys){
      let playerName = boxscore["Entries"][key]["Player Name"];
      let playerScores,playerStats;
      if(DEBUG) console.log(`Loading ${key}: ${playerName}...`);
      playerScores = playersScores[playerName];
      if(!(year in playerScores)){
        playerScores[year] = {...newPlayerScores};
        playerScores[year]["Year"] = year;
      }
      if(DEBUG) console.log(`Updating ${key}: ${playerName} Scores...`);
      playerScores = addPlayerScores(playerScores, boxscore, scores, seasonScores, key);
      if(DEBUG) console.log(`Loading ${key}: ${playerName} Stats...`);
      playerStats = playersStats[playerName];
      if(DEBUG) console.log(`Updating ${key}: ${playerName} Stats...`);
      playerStats = updatePlayerStats(playerStats, boxscore, scores, key);
    }
  }
  scores = sortHeaders(scores);

  if(DEBUG) console.log("Saving data to Google Sheets...");

  console.log("Attempting to save All time Scores data to Google Sheets...");
  if(LeagueofBrothersFunctions.objToGoogleSheets(scores, false, true));
    console.log("Success saving All Time Scores data to Google Sheets!");
  console.log("Attempting to save Season Scores data to Google Sheets...");
  for(let index of Object.keys(seasons)){
    if(index == -1)
        continue;
    console.log(`Attempting to save ${index} Scores data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(seasonsScores[index], false, true));
      console.log(`Success saving ${index} Scores data to Google Sheets!`);
    console.log(`Attempting to save ${index} Stats data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(seasonsStats[index], true));
      console.log(`Success saving ${index} Stats data to Google Sheets!`);
  }
  for(let index of Object.keys(teams)){
    if(index == -1 || !(index in teamsScores))
        continue;
    console.log(`Attempting to save ${index} Scores data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(teamsScores[index], false, true));
      console.log(`Success saving ${index} Scores data to Google Sheets!`);
    console.log(`Attempting to save ${index} Stats data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(teamsStats[index], true));
      console.log(`Success saving ${index} Stats data to Google Sheets!`);
  }
  for(let index of Object.keys(owners)){
    if(index == -1)
        continue;
    console.log(`Attempting to save ${index} Stats data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(ownersStats[index], true));
      console.log(`Success saving ${index} Stats data to Google Sheets!`);
  }
  for(let index of Object.keys(playersScores)){
    if(index == -1 || players[index]["Status"] == 1)
        continue;
    console.log(`Attempting to save ${index} Player Score data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(playersScores[index], false, true));
      console.log(`Success saving ${index} Player Score data to Google Sheets!`);
    console.log(`Attempting to save ${index} Player Stat data to Google Sheets...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(playersStats[index], true));
      console.log(`Success saving ${index} Player Stat data to Google Sheets!`);
    players[index]["Status"] = 1;
    if(LeagueofBrothersFunctions.objToGoogleSheets(players, false, true))
      console.log(`Success saving ${index} Player data to Google Sheets!`);
  }
  for(let [index, row] of Object.entries(players)){
    if(index == -1)
        continue;
    row["Status"] = 0;
  }
  if(LeagueofBrothersFunctions.objToGoogleSheets(players, false, true))
      console.log(`Success saving Player data to Google Sheets!`);
  
}