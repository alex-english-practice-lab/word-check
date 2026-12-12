// Read-only projections of the saved final report. Never run or change scoring.
export function assessmentFacts(report,completedAt){
 const bands=report.bands||[],application=report.application||null;
 return {completedAt,total:report.questionCount,
  recognition:{correct:bands.reduce((n,b)=>n+b.correct,0),answered:bands.reduce((n,b)=>n+b.n,0)},
  application:application?{correct:application.reduce((n,d)=>n+d.correct,0),answered:application.reduce((n,d)=>n+d.n,0)}:null,
  families:report.familyProfile?{bothRecognized:report.familyProfile.bothRecognized,completed:report.familyProfile.completed,planned:report.familyProfile.planned}:null};
}
export function studentSummary(report,completedAt){
 if(!report||!completedAt)return null;
 return {view:'student-summary-v2',...assessmentFacts(report,completedAt)};
}
