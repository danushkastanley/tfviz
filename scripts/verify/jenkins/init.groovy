// Core Jenkins only (the plugin update centre is unreachable from this sandbox):
// a freestyle job with the same shell step and archive pattern as docs/ci.md.
import jenkins.model.*
import hudson.model.FreeStyleProject
import hudson.tasks.Shell
import hudson.tasks.ArtifactArchiver
def j = Jenkins.get()
j.setSecurityRealm(hudson.security.SecurityRealm.NO_AUTHENTICATION)
j.setAuthorizationStrategy(new hudson.security.AuthorizationStrategy.Unsecured())
j.setCrumbIssuer(null)
j.setNumExecutors(1)
def job = j.getItem('tfviz-report') ?: j.createProject(FreeStyleProject, 'tfviz-report')
job.getBuildersList().clear()
job.getBuildersList().add(new Shell('''#!/usr/bin/env bash
set -euo pipefail
set +x
umask 077
mkdir -p artefacts
cat /opt/tfviz/plan.json | /opt/tfviz/tfviz plan --input - --output artefacts/infra-report.html --force
echo "unrelated" > artefacts/should-not-be-archived.txt
'''))
def archiver = new ArtifactArchiver('artefacts/infra-report.html')
archiver.setFingerprint(true)
archiver.setAllowEmptyArchive(false)
job.getPublishersList().clear()
job.getPublishersList().add(archiver)
job.save()
j.save()
