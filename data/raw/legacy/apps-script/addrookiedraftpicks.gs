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
  TransactionFunctions.submitRookiePick(e);
}