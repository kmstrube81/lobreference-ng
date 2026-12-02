function onFormSubmit(e) {
  // for tests
  if (!e) { 
    // test object
    let form = FormApp.getActiveForm()
    let responses = form.getResponses();
    e = {"authMode":"FULL",
         "response": responses[responses.length - 1], // last response
         "source": form,
         "triggerUid":"5125265"};
  };
  
  let flag = AwardsFunctions.addAwards(e,"MVP");

  if(flag)
    console.log("Votes Successfuly Saved!");
  else
    console.log("Failed to save votes!");

}