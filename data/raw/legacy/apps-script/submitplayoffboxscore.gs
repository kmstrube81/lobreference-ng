function onFormSubmit(e) {
  //if function is ran manually instead of triggered, e is not set so load most recent response instead
  if (!e){ 
    let form = FormApp.getActiveForm()
    let responses = form.getResponses();
    e = {"authMode":"FULL",
         "response": responses[responses.length - 1], //latest response
         "source": form,
         "triggerUid":"5125265"};
  }
  BoxScoreFunctions.addPlayoffBoxscore(e);   
}