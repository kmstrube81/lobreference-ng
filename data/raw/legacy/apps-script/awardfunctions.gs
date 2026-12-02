//set debug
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
//Load owners
let owners;
try {
  if(DEBUG) console.log(`Loading Owners...`);
  owners = LeagueofBrothersFunctions.googleSheetsToObj(LeagueofBrothersFunctions.getGlobalVar("ownersID"));
} catch (error) {
  if(DEBUG ) console.log(error.message);
}
/**
 * processes specified form response to add awards and related functions
 *
 * @param {object} google forms response object
 * @return {boolean} returns true if successful or false otherwise
 */
function addAwards(form, award) {
  let attempts = 0;
  //wait for vars to load
  while (!owners || !players){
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

  let year, first, second, third;
  let blurb = "";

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
      case "Blurb":
        blurb = answers[i].getResponse();
        break;
      default: break;
    }
  }
  let flag;
  //save votes
  flag = processVotes(first,second,third,year,award,blurb)
  
  return flag;
}
/**
 * processes votes and adds them to award log
 *
 * @param {string} first
 * @param {string} second
 * @param {string} third
 * @param {number} year
 * @param {string} award
 * @param {string} blurb
 * @return {boolean} returns true if successful or false otherwise
 */
function processVotes(first, second, third, year, award, blurb = ""){
  if(DEBUG) console.log(`Opening Awards...`);
  let awards;
  try {
    if(DEBUG) console.log(`Loading Awards...`);
    awards = LeagueofBrothersFunctions.googleSheetsToObj(LeagueofBrothersFunctions.getGlobalVar("awardsID"));
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }
  if(DEBUG) console.log("Getting ID Number from latest votes...");
  let ids = Object.keys(awards);
  let id = ids[ids.length - 2];
  let row = id + 1;
  
  let oldWinner = determineWinner(awards, award, year);

  if(first){
    awards[row] = {
      "voteid" : row,
      "award name" : award,
      "award year" : year,
      "name" : first,
      "vote value" : 5,
      "blurb" : blurb
    };
    row++;
  }
  if(second){
    awards[row] = {
      "voteid" : row,
      "award name" : award,
      "award year" : year,
      "name" : second,
      "vote value" : 3,
      "blurb" : blurb
    };
    row++;
  }
  if(third){
    awards[row] = {
      "voteid" : row,
      "award name" : award,
      "award year" : year,
      "name" : third,
      "vote value" : 1,
      "blurb" : blurb
    };
  }
  if(!LeagueofBrothersFunctions.objToGoogleSheets(awards))
    return false;
  let newWinner = determineWinner(awards, award, year);
  if(DEBUG) console.log(`Processing Winners...`);
  if(oldWinner == newWinner){
    return true; //winners are the same, nothing to do
  } else {
    for( let winner of newWinner){
      if(winner in players){
        if(DEBUG) console.log(`Saving ${winner}'s awards`);
        let stats;
        try{
          if(DEBUG) console.log(`Loading ${winner} Stats...`);
          stats = LeagueofBrothersFunctions.googleSheetsToObj(players[winner]["ID"],players[winner]["Stats GID"],true);
        } catch (error) {
          if(DEBUG ) console.log(error.message);
          return false;
        }
        stats["awards"] = LeagueofBrothersFunctions.mergeString(`${year} ${award}`,stats["awards"]);
        if(!LeagueofBrothersFunctions.objToGoogleSheets(stats,true))
          return false;
      } else if(winner in owners) {
        if(DEBUG) console.log(`Saving ${winner}'s awards`);
        let stats;
        try{
          if(DEBUG) console.log(`Loading ${winner} Stats...`);
          stats = LeagueofBrothersFunctions.googleSheetsToObj(owners[winner]["ID"],0,true);
        } catch (error) {
          if(DEBUG ) console.log(error.message);
          return false;
        }
        stats["awards"] = LeagueofBrothersFunctions.mergeString(`${year} ${award}`,stats["awards"]);
        if(!LeagueofBrothersFunctions.objToGoogleSheets(stats,true))
          return false;
      }
    }
    return true;
  } 
  return false; //how did execution get here?
}
/**
 * determines winner of specified award during specified year
 *
 * @param {object} awards
 * @param {string} award
 * @param {number} year
 * @return {object} returns a string if its one winner or object if multiple
 */
function determineWinner(awards, award, year) {
  let nominees = {};
  let winners = new Array();
  let topScore = 0;
  for(let [index,row] of Object.entries(awards)){
    if(index == -1 || row["award name"] != award || row["award year"] == year)
      continue;
    let name = row["name"];
    let score = row["vote value"];
    if (!nominees[name]) {
      nominees[name] = 0; // Initialize score for new player
    }
    if(score == -1){
      nominees[name] = 999;
      winners.push(name);
    } else {
      nominees[name] += score;
      if (nominees[name] > topScore) {
        topPlayer = name;
        topScore = nominees[name];
      }
    }
  }
  for(let [name,score] of Object.entries(nominees)){
    switch(award){
      case "Hall of Fame":
        if((score > 3 && year < 2020) || score > 5){
          winners.push(name);
        }
        break;
      default:
        if(score == topScore)
          winners.push(name);
    }
  }
  return winners;
}
/**
 * clears awards from all players
 *
 * @param {object} awards
 * @param {string} award
 * @param {number} year
 * @return {boolean} returns a true if finished
 */
function clearAwards(){
  //clear owner awards
  for(let [index,owner] of Object.entries(owners)){
    if(index == -1)
      continue;
    console.log(`clearing ${owner["name"]} awards...`);
    let id = owner["id"];
    let ownerStats = LeagueofBrothersFunctions.googleSheetsToObj(id,0,true);
    ownerStats["awards"] = "";
    if(LeagueofBrothersFunctions.objToGoogleSheets(ownerStats,true))
      console.log(`cleared ${owner["name"]} awards!`);
  }
  //clear team awards
  for(let [index,team] of Object.entries(teams)){
    if(index == -1)
      continue;
    console.log(`clearing ${team["Name"]} awards...`);
    let id = team["ID"];
    let gid = team["Stats GID"];
    let teamStats = LeagueofBrothersFunctions.googleSheetsToObj(id,gid,true);
    teamStats["awards"] = "";
    if(LeagueofBrothersFunctions.objToGoogleSheets(teamStats,true))
      console.log(`cleared ${team["Name"]} awards!`);
  }

  for(let [index,player] of Object.entries(players)){
    if(index == -1)
      continue;
    console.log(`clearing ${player["Name"]} awards`);
    if(player["Status"])
      continue;
    let id = player["ID"];
    let gid = player["Stats GID"];
    let playerStats = LeagueofBrothersFunctions.googleSheetsToObj(id,gid,true);
    playerStats["awards"] = "";
    if(LeagueofBrothersFunctions.objToGoogleSheets(playerStats,true)){
      console.log(`cleared ${player["Name"]} awards!`);
      player["Status"] = 1;
      LeagueofBrothersFunctions.objToGoogleSheets(players);
    } else {
      return false;
    }
  }
  for(let [index,player] of Object.entries(players)){
    if(index == -1)
      continue;
    player["Status"] = "";
  }
  if(LeagueofBrothersFunctions.objToGoogleSheets(players)){
    console.log(`successfuly cleared all awards`);
    return true;
  }
  return false;
}
/**
 * reprocesses votes, division winners and postseason winners and gives awards to the winenrs
 *
 * @return {boolean} returns a true if finished
 */
function reprocessAwards(){
  if(DEBUG) console.log(`reprocessing votes...`);
  if(!reprocessVotes()){
    console.log(`failed counting votes!`);
    return false;
  }
  if(DEBUG) console.log(`finished processing votes!`);
  if(DEBUG) console.log(`reprocessing standings...`);
  if(!awardDivisionTrophies()){
    console.log(`failed determining division winners!`);
    return false;
  }
  if(DEBUG) console.log(`finished processing standings!`);
  if(DEBUG) console.log(`reprocessing postseason...`);
  if(!awardPostseasonResults()){
    console.log(`failed determining postseason winners!`);
    return false;
  }
  if(DEBUG) console.log(`finished processing postseason!`);
  if(DEBUG) console.log(`finished reprocessing awards!`)
  return true;
}
/**
 * reprocesses votes and assigns awards to the winenrs
 *
 * @return {boolean} returns a true if finished
 */
function reprocessVotes(){
  if(DEBUG) console.log(`Opening Awards...`);
  let awards;
  try {
    if(DEBUG) console.log(`Loading Awards...`);
    awards = LeagueofBrothersFunctions.googleSheetsToObj(LeagueofBrothersFunctions.getGlobalVar("awardsID"));
  } catch (error) {
    if(DEBUG ) console.log(error.message);
    return false;
  }

  let nominees = {};
  let winners = {};
  let topScores = {};
  let topPlayers = {};
  for(let [index,row] of Object.entries(awards)){
    if(index == -1)
      continue;
    let name = row["name"];
    let score = row["vote value"];
    let year = row["award year"];
    let award = row["award name"];
    if(!(year in nominees)){
      nominees[year] = {};
    }
    if(!(award in nominees[year])){
      nominees[year][award] = {};
    }
    if (!(name in nominees[year][award])) {
      nominees[year][award][name] = 0; // Initialize score for new player
    }

    if(!(year in winners)){
      winners[year] = {};
    }
    if(!(award in winners[year])){
      winners[year][award] = new Array();
    }
    if(!(year in topScores)){
      topScores[year] = {};
    }
    if(!(award in topScores[year])){
      topScores[year][award] = 0;
    }
    if(!(year in topPlayers)){
      topPlayers[year] = {};
    }
    if(!(award in topPlayers[year])){
      topPlayers[year][award] = "";
    }
    if(score == -1){
      nominees[year][award][name] = 999;
      winners[year][award].push(name);
    } else {
      nominees[year][award][name] += score;
      if (nominees[year][award][name] > topScores[year][award]) {
        topPlayers[year][award] = name;
        topScores[year][award] = nominees[year][award][name];
      }
    }
  }
  for(let [year,awards] of Object.entries(nominees)){
    for(let [award,players] of Object.entries(awards)){
      for(let [name,score] of Object.entries(players)){
        switch(award){
          case "Hall of Fame":
            if((score > 3 && year < 2020) || score > 5){
              winners[year][award].push(name);
            }
            break;
          default:
            if(score == topScores[year][award])
              winners[year][award].push(name);
        }
      }
    }
  }
  if(DEBUG) console.log(`Saving awards to winners...`);
  for(let [year, awards] of Object.entries(winners)){
    for(let [award, newWinner] of Object.entries(awards)){
      for( let winner of newWinner){
        if(winner in players){
          if(DEBUG) console.log(`Saving ${winner}'s awards`);
          let stats;
          try{
            if(DEBUG) console.log(`Loading ${winner} Stats...`);
            stats = LeagueofBrothersFunctions.googleSheetsToObj(players[winner]["ID"],players[winner]["Stats GID"],true);
          } catch (error) {
            if(DEBUG ) console.log(error.message);
            return false;
          }
          stats["awards"] = LeagueofBrothersFunctions.mergeString(`${year} ${award}`,stats["awards"]);
          if(!LeagueofBrothersFunctions.objToGoogleSheets(stats,true))
            return false;
        } else if(winner in owners) {
          if(DEBUG) console.log(`Saving ${winner}'s awards`);
          let stats;
          try{
            if(DEBUG) console.log(`Loading ${winner} Stats...`);
            stats = LeagueofBrothersFunctions.googleSheetsToObj(owners[winner]["id"],0,true);
          } catch (error) {
            if(DEBUG ) console.log(error.message);
            return false;
          }
          stats["awards"] = LeagueofBrothersFunctions.mergeString(`${year} ${award}`,stats["awards"]);
          if(!LeagueofBrothersFunctions.objToGoogleSheets(stats,true))
            return false;
        }
      }
    }
  }
  return true;
}
/**
 * determines division standings for each season and awards division title to winning teams
 *
 * @return {boolean} returns a true if finished
 */
function awardDivisionTrophies(){
  let seasons;
  try {
    if(DEBUG) console.log(`Loading Seasons...`);
    seasons = LeagueofBrothersFunctions.googleSheetsToObj(LeagueofBrothersFunctions.getGlobalVar("seasonsIndexID"));
  } catch (error){
    if(DEBUG) console.log(error);
    return false;
  }
  for(let [index,season] of Object.entries(seasons)){
    if(index == -1)
      continue;
    let year = season["Year"];
    let id = season["ID"];
    let gid = season["Standings GID"];
    let seasonStats;
    try {
      if(DEBUG) console.log(`Loading ${year} Season Standings...`);
      seasonStats = LeagueofBrothersFunctions.googleSheetsToObj(id,gid,true);
    } catch (error){
      if(DEBUG) console.log(error);
      return false;
    }
    let numgames = !isNaN(parseInt(seasonStats["numgames"])) ? parseInt(seasonStats["numgames"]) : -1;
    let numteams = !isNaN(parseInt(seasonStats["numteams"])) ? parseInt(seasonStats["numteams"]) : 1;
    let divawins = !isNaN(parseInt(seasonStats["divawins"])) ? parseInt(seasonStats["divawins"]) : 0;
    let divalosses = !isNaN(parseInt(seasonStats["divalosses"])) ? parseInt(seasonStats["divalosses"]) : 0;
    let divbwins = !isNaN(parseInt(seasonStats["divbwins"])) ? parseInt(seasonStats["divbwins"]) : 0;
    let divblosses = !isNaN(parseInt(seasonStats["divblosses"])) ? parseInt(seasonStats["divblosses"]) : 0;
    if(numgames * numteams == divawins + divalosses + divbwins + divblosses){
      if(DEBUG) console.log(`${year} Season is complete. Awarding Division Titles...`);
      seasonStats = LeagueofBrothersFunctions.determineStandings(seasonStats,teams);
      let divaWinner = seasonStats["divarank1team"] ? teams[seasonStats["divarank1team"]] : "";
      let divbWinner = seasonStats["divbrank1team"] ? teams[seasonStats["divbrank1team"]] : "";
      if(divaWinner){
        let divaWinnerStats = LeagueofBrothersFunctions.googleSheetsToObj(divaWinner["ID"],divaWinner["Stats GID"], true);
        divaWinnerStats["awards"] = LeagueofBrothersFunctions.mergeString(`${year} ${seasonStats["divaname"]} Champion`,divaWinnerStats["awards"]);
        if(LeagueofBrothersFunctions.objToGoogleSheets(divaWinnerStats,true))
          console.log(`${seasonStats["divaname"]} title awarded to ${divaWinner["Name"]}...`);
        else 
          return false;
      }
      if(divbWinner){
        let divbWinnerStats = LeagueofBrothersFunctions.googleSheetsToObj(divbWinner["ID"],divbWinner["Stats GID"], true);
        divbWinnerStats["awards"] = LeagueofBrothersFunctions.mergeString(`${year} ${seasonStats["divbname"]} Champion`,divbWinnerStats["awards"]);
        if(LeagueofBrothersFunctions.objToGoogleSheets(divbWinnerStats,true))
          console.log(`${seasonStats["divbname"]} title awarded to ${divbWinner["Name"]}...`);
        else 
          return false;
      }
    } else {
      if(DEBUG) console.log(`${year} Season in progress or data incomplete!`);
    }
  }
  if(DEBUG) console.log(`Processed all seasons!`);
  return true;
}
/**
 * determines division standings for each season and awards division title to winning teams
 *
 * @return {boolean} returns a true if finished
 */
function awardPostseasonResults(){
  if(DEBUG) console.log(`loading finals...`);
  let boxscoreFinals;
  let id = LeagueofBrothersFunctions.getGlobalVar("playoffBoxscoreID");
  let gid = LeagueofBrothersFunctions.getGlobalVar("playoffBoxscoreFinalsGID")
  try {
    boxscoreFinals = LeagueofBrothersFunctions.googleSheetsToObj(id,gid);
  } catch (error){
    if(DEBUG) console.log(error);
    return false;
  }
  let boxscoreLines;
  try {
    boxscoreLines = LeagueofBrothersFunctions.googleSheetsToObj(id, 0, false, true, 9);
  } catch (error){
    if(DEBUG) console.log(error);
    return false;
  }
  let results = {};
  if(DEBUG) console.log('processing finals...');
  for([index,final] of Object.entries(boxscoreFinals)){
    let type = final["Type"];
    let year = final["Year"];
    
    if(!results[`${type}s${year}`]){
      results[`${type}s${year}`] = {};
      results[`${type}s${year}`]["Type"] = final["Type"];
      results[`${type}s${year}`]["Year"] = year;
      results[`${type}s${year}`]["Away Team"] = final["Away Team"];
      results[`${type}s${year}`]["Away Seed"] = final["Away Seed"];
      results[`${type}s${year}`]["Home Team"] = final["Home Team"];
      results[`${type}s${year}`]["Home Seed"] = final["Home Seed"];
      results[`${type}s${year}`]["Away Team Score"] = parseInt(final["Away Team Score"]);
      results[`${type}s${year}`]["Home Team Score"] = parseInt(final["Home Team Score"]);
      results[`${type}s${year}`]["HFA"] = parseInt(final["HFA"]);
      results[`${type}s${year}`]["Game ID 1"] = final["ID"];
      results[`${type}s${year}`]["Game ID 2"] = 0;
      results[`${type}s${year}`][`awayHomeWin`] = (results[`${type}s${year}`]['Away Team Score'] > results[`${type}s${year}`]['Home Team Score'] ||
              (results[`${type}s${year}`]['Away Team Score'] == results[`${type}s${year}`]['Home Team Score'] && 
                results[`${type}s${year}`]['Away Seed'] < results[`${type}s${year}`]['Home Seed']
              )
            ) ? true : false;
    } else {
      results[`${type}s${year}`]["Away Team Score"] += parseInt(final["Away Team Score"]);
      results[`${type}s${year}`]["Home Team Score"] += parseInt(final["Home Team Score"]);
      results[`${type}s${year}`]["HFA"] += parseInt(final["HFA"]);
      results[`${type}s${year}`]["Game ID 2"] = final["ID"];
      results[`${type}s${year}`][`awayHomeWin`] = (results[`${type}s${year}`]['Away Team Score'] > results[`${type}s${year}`]['Home Team Score'] ||
              (results[`${type}s${year}`]['Away Team Score'] == results[`${type}s${year}`]['Home Team Score'] && 
                results[`${type}s${year}`]['Away Seed'] < results[`${type}s${year}`]['Home Seed']
              )
            ) ? true : false;
    }
  }
  let gameID = 0;
  let oldID = -1;
  let topPlayers = {};
  let topScores = {};
  let awardPlayers = {};
  if(DEBUG) console.log('compiling player stats...');
  for(let line of Object.values(boxscoreLines)){
    let year = line["Year"];
    let type = parseInt(line["Type"]);
    let name = line["Player Name"];
    let pos = line["Position"];
    let score = line["Points"];
    let team,awayHome;
    switch(pos){
      case "awayqb":
      case "awayrb":
      case "awaywr1":
      case "awaywr2":
      case "awayte":
      case "awayflex1":
      case "awayflex2":
      case "awaydst":
      case "awayk":
        team = line["Away Team"];
        awayHome = results[`${type}s${year}`][`awayHomeWin`] ? true : false;
        break;
      case "homeqb":
      case "homerb":
      case "homewr1":
      case "homewr2":
      case "homete":
      case "homeflex1":
      case "homeflex2":
      case "homedst":
      case "homek":
        team = line["Home Team"];
        awayHome = results[`${type}s${year}`][`awayHomeWin`] ? false : true;
        break;
    }
    switch(type){
      case 0:
        let player = players[name];
        if(DEBUG) console.log(`adding ${year} probowl to ${name}!`);
        if(!(name in awardPlayers)){
          let playerStats;
          try {
            let id = player["ID"];
            let gid = player["Stats GID"];
            playerStats = LeagueofBrothersFunctions.googleSheetsToObj(id,gid,true);
          } catch(error) {
            if(DEBUG) console.log(error);
            return false;
          }
          awardPlayers[name] = playerStats;
        }
        awardPlayers[name]["awards"] = LeagueofBrothersFunctions.mergeString(`${year} Pro Bowl`,awardPlayers[name]["awards"]);
        break;
      case 1:
        if(awayHome){
          let player = players[name];
          if(DEBUG) console.log(`adding ${year} championship to ${name}!`);
          if(!(name in awardPlayers)){
            let playerStats;
            try {
              let id = player["ID"];
              let gid = player["Stats GID"];
              playerStats = LeagueofBrothersFunctions.googleSheetsToObj(id,gid,true);
            } catch(error) {
              if(DEBUG) console.log(error);
              return false;
            }
            awardPlayers[name] = playerStats;
          }
          awardPlayers[name]["awards"] = LeagueofBrothersFunctions.mergeString(`${year} Champion`,awardPlayers[name]["awards"]);
          
          if(!(year in topPlayers)){
            topPlayers[year] = {};
            topPlayers[year][name] = score;
          }
          if(!(name in topPlayers[year])){
            topPlayers[year][name] = score;
          } else {
            topPlayers[year][name] += score;
          }
          if(!(year in topScores)){
            topScores[year] = 0;
          }
          if(topPlayers[year][name] > topScores[year]){
            topScores[year] = topPlayers[year][name];
          }
        }
        break;
      case 2:
        if((results[`${type}s${year}`]["Away Team"] == team && results[`${type}s${year}`]["awayHomeWin"]) || (results[`${type}s${year}`]["Home Team"] == team && !results[`${type}s${year}`]["awayHomeWin"])){
          if(!(year in topPlayers)){
            topPlayers[year] = {};
            topPlayers[year][name] = score;
          }
          if(!(name in topPlayers[year])){
            topPlayers[year][name] = score;
          } else {
            topPlayers[year][name] += score;
          }
          if(!(year in topScores)){
            topScores[year] = 0;
          }
          if(topPlayers[year][name] > topScores[year]){
            topScores[year] = topPlayers[year][name];
          }
        }
        break;
    }
    if(oldID != `${type}s${year}` && type == 1){
      team = results[`${type}s${year}`][`awayHomeWin`] ? teams[results[`${type}s${year}`][`Away Team`]] : teams[results[`${type}s${year}`][`Home Team`]];
      if(DEBUG) console.log(`adding ${year} championship to ${team["Name"]}!`);
      let teamStats;
      try {
        let id = team["ID"];
        let gid = team["Stats GID"];
        teamStats = LeagueofBrothersFunctions.googleSheetsToObj(id,gid,true);
      } catch(error) {
        if(DEBUG) console.log(error);
        return false;
      }
      teamStats["awards"] = LeagueofBrothersFunctions.mergeString(`${year} Champion`,teamStats["awards"]);
      if(DEBUG) console.log(`updating ${team["Name"]} awards...`);
      if(LeagueofBrothersFunctions.objToGoogleSheets(teamStats,true)){
        if(DEBUG) console.log(`Successfully updated ${team["Name"]} awards!`);
      } else {
        return false;
      }
      oldID = `${type}s${year}`;
    }
  }
  for(let [year,topScore] of Object.entries(topScores)){
    for(let [name, score] of Object.entries(topPlayers)){
      console.log(`${name} score is ${score}. topscore ${topScore}`);
      if(score == topScore){
        let player = players[name];
        if(DEBUG) console.log(`adding ${year} playoff MVP to ${name}!`);
        if(!(name in awardPlayers)){
          let playerStats;
          try {
            let id = player["ID"];
            let gid = player["Stats GID"];
            playerStats = LeagueofBrothersFunctions.googleSheetsToObj(id,gid,true);
          } catch(error) {
            if(DEBUG) console.log(error);
            return false;
          }
          awardPlayers[name] = playerStats;
        }
        awardPlayers[name]["awards"] = LeagueofBrothersFunctions.mergeString(`${year} Playoffs MVP`,awardPlayers[name]["awards"]);
      }
    }
  }
  for(let[name,playerStats] of Object.entries(awardPlayers)){
    if(DEBUG) console.log(`updating ${name} awards...`);
    if(LeagueofBrothersFunctions.objToGoogleSheets(playerStats,true)){
      if(DEBUG) console.log(`Successfully updated ${name} awards!`);
    } else {
      return false;
    }
  }
  return true;
}